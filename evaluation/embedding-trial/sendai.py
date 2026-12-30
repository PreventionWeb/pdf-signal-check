# Numbered paragraphs of the Sendai Framework per language, aligned by paragraph number. Usage: python3 -I sendai.py <dir with en.pdf …> <out.json>
import json, re, subprocess, sys, unicodedata
DIGITS = str.maketrans('٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789')
result = {}
for language in 'en fr es ru ar zh'.split():
    text = subprocess.run(['pdftotext', '-enc', 'UTF-8', f'{sys.argv[1]}/{language}.pdf', '-'], capture_output=True, text=True, check=True).stdout
    # Arabic is stored as presentation forms; normalise so the trial measures the models, not this file's encoding.
    text = unicodedata.normalize('NFKC', re.sub(r'[\u200e\u200f\u202a-\u202e\u2066-\u2069]', '', text)).translate(DIGITS)
    pattern = r'^-?\s*(\d{1,2})\s*-?\s*([^\d\s).\/-].*)$' if language == 'ar' else r'^(\d{1,2})\s*[.．、]\s*(\S.*)$'
    paragraphs, current = {}, None
    for line in map(str.strip, text.split('\n')):
        match = re.match(pattern, line)
        if match and int(match[1]) == len(paragraphs) + 1:
            current = int(match[1]); paragraphs[current] = match[2]
        elif current and line and not re.fullmatch(r'[\d\s/]+', line): paragraphs[current] += ' ' + line
    result[language] = {k: v[:400] for k, v in paragraphs.items()}
    print(language, len(paragraphs), file=sys.stderr)
json.dump(result, open(sys.argv[2], 'w'), ensure_ascii=False)
