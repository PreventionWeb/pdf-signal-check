# Developer-only: uv run --with onnx --with numpy python shrink-embeddings.py model_q4.onnx out.onnx
# Stores the token table as int8 with one scale per token. Attention weights stay 4-bit, so WebGPU still runs the heavy layers.
import sys
import numpy as np, onnx
from onnx import TensorProto, helper, numpy_helper
model = onnx.load(sys.argv[1]); graph = model.graph
table = max(graph.initializer, key=lambda t: int(np.prod(t.dims)) if t.data_type == TensorProto.FLOAT else 0)
gathers = [n for n in graph.node if table.name in n.input]
assert len(gathers) == 1 and gathers[0].op_type == 'Gather', [(n.op_type, n.name) for n in gathers]
gather = gathers[0]; weights = numpy_helper.to_array(table)
print('table', table.name, weights.shape, 'opset', [(o.domain, o.version) for o in model.opset_import])
scale = np.maximum(np.abs(weights).max(axis=1, keepdims=True), 1e-9) / 127
small = np.clip(np.round(weights / scale), -127, 127).astype(np.int8)
print('max error', float(np.abs(small * scale - weights).max()))
ids, out = gather.input[1], gather.output[0]; at = list(graph.node).index(gather)
nodes = [helper.make_node('Gather', ['tok_i8', ids], ['tok_i8_rows'], axis=0), helper.make_node('Gather', ['tok_scale', ids], ['tok_scale_rows'], axis=0),
  helper.make_node('Cast', ['tok_i8_rows'], ['tok_f32'], to=TensorProto.FLOAT), helper.make_node('Mul', ['tok_f32', 'tok_scale_rows'], [out])]
graph.node.remove(gather); graph.initializer.remove(table)
for offset, node in enumerate(nodes): graph.node.insert(at + offset, node)
graph.initializer.extend([numpy_helper.from_array(small, 'tok_i8'), numpy_helper.from_array(scale.astype(np.float32), 'tok_scale')])
onnx.checker.check_model(model); onnx.save(model, sys.argv[2])
