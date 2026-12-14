// The words of the story: scene labels, captions and narration. Kept apart from the art so the narration
// generator (scripts/generate-story-narration.mjs) and the drift test can read them in plain Node.
// Captions mark key words as [word|colour]. `speak` is the TTS input when it differs from the displayed narration.

export const finding = data => (data.well.figureAlt || '').split('. ').pop().replace(/\.$/, '') || 'South is highest';
export const stepNumber = text => text.match(/^(\d)/)?.[1];
export const yearOf = text => text?.match(/(19|20)\d\d/)?.[0];
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
/** "+0.7 m" → "plus zero point seven metres", so the voice says the number the way a person would. */
/** 2024 → "twenty twenty-four", so no voice reads it as a quantity. */
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const TEENS = ['ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const pair = n => n < 10 ? `oh ${WORDS[n]}` : n < 20 ? TEENS[n - 10] : `${TENS[Math.floor(n / 10)]}${n % 10 ? `-${WORDS[n % 10]}` : ''}`;
export const spokenYear = year => `${pair(Math.floor(year / 100))} ${pair(year % 100)}`;
export const spokenMeasure = text => text.replace(/^\+/, 'plus ').replace(/(\d)\.(\d)/, (_, a, b) => `${WORDS[a]} point ${WORDS[b]}`).replace(/\s*m$/, ' metres');

/** "1 thing to fix, 4 to check" → { fix: 1, check: 4 }. */
export const headlineCounts = headline => ({ fix: Number(headline.match(/(\d+) things? to fix/)?.[1] || 0), check: Number(headline.match(/(\d+)( things?)? to check/)?.[1] || 0) });

export function storyScript(data) {
  const sentence = finding(data);
  const order = data.partly.tagSteps.map(stepNumber);
  const orphan = data.scrambled.drawnLines.at(-1);
  const savedYear = yearOf(data.partly.savedTitle), coverYear = yearOf(data.travel.title);
  const { fix, check } = headlineCounts(data.scrambled.headline);
  const say = n => WORDS[n] || String(n);
  // `speak` is the spoken form where it differs from the written `narration` (numbers and years said as words).
  // Emphasis comes from wording and ordinary punctuation, not inserted pauses.
  return [
    {
        "id": "says-it",
        "chapter": { "number": 1, "title": "Who needs your report?" },
        "label": "Your report says it",
        "narrationLeadInMs": 1100,
        "caption": "Your report says it. But can [everyone|purple] understand it?",
        "narration": "Your report says it. But can everyone understand it?"
    },
    {
        "id": "readers",
        "label": "Seeing, listening, processing",
        "caption": "People [see|teal], people [listen|purple], and machines analyse and process. A screen reader speaks the page aloud.",
        "narration": "Your report reaches people who see the page, people who listen as a screen reader speaks it aloud, and machines that analyse and process it."
    },
    {
        "id": "machines",
        "label": "Machines, and reach",
        "caption": "[Web search, data tools and AI chatbots|purple] can widen your report's reach. Hidden formatting mistakes can spread errors too.",
        "narration": "Web search helps people find reports. Data tools compare findings for researchers, and AI chatbots answer questions. These tools can bring your findings to wider audiences. But a small mistake in hidden formatting can spread errors just as widely."
    },
    {
        "id": "chapter-demonstrations",
        "label": "Where meaning gets lost",
        "chapter": {
            "number": 2,
            "title": "Where meaning gets lost"
        },
        "isChapterCard": true,
        "minDuration": 3.5,
        "caption": "To understand the risk, let's follow [one finding|teal].",
        "narration": "To understand the risk, let's follow one finding."
    },
    {
        "id": "picture",
        "label": "One clear finding",
        "caption": "A [bar chart|purple] shows water clarity at three stations. South has the tallest bar and the clearest water.",
        "narration": "In this fictional report, a picture of a bar chart shows water clarity at three stations. On the page, the meaning is clear: South has the tallest bar and the clearest water."
    },
    {
        "id": "layers",
        "label": "Meaning behind the page",
        "caption": "The picture alone may not [reach everyone|purple]. Text and invisible labels called tags help people and machines follow the report.",
        "narration": "But the picture alone may not reach everyone. This PDF also holds text that machines extract, and invisible labels called tags that guide the reading order."
    },
    {
        "id": "no-description",
        "label": "The finding is missing",
        "caption": "With [no written description|red], a screen reader may only say “image”. People and machines can miss the finding.",
        "narration": "Here, the chart image has no written description. A screen reader may only say “image”, so people and machines can miss the finding."
    },
    {
        "id": "order",
        "label": "Having tags is not enough",
        "caption": `The method steps come out as [${order.join(", ")}|coral]: store before collect. Like icing a cake before baking it.`,
        "narration": `Having tags isn't enough. Here, they put the method steps out of order: ${order.join(', ')}. Store comes before collect. It's like icing a cake before baking it.`,
        "speak": `Having tags isn't enough. Here, they put the method steps out of order: ${order.map(say).join(', ')}. Store comes before collect. It's like icing a cake before baking it.`,
    },
    {
        "id": "lonely-number",
        "label": "A number without its meaning",
        "caption": `[${orphan}|coral] highlights a rise in water clarity. In copied-out text, it loses the label that explains it.`,
        "narration": `On the page, ${orphan} highlights a rise in water clarity. In copied-out text, the number loses its label, so people and machines may not know what it means.`,
        "speak": `On the page, ${spokenMeasure(orphan)} highlights a rise in water clarity. In copied-out text, the number loses its label, so people and machines may not know what it means.`,
    },
    {
        "id": "wrong-title",
        "label": "Last year's title",
        "caption": `The cover says [${coverYear}|teal]. The saved title says [${savedYear}|red]. Which year does the report describe?`,
        "narration": `The cover shows ${coverYear}, while the saved title still says ${savedYear}, a detail easily carried over from last year's file. Cover and saved title give software conflicting clues.`,
        "speak": `The cover shows ${spokenYear(Number(coverYear))}, while the saved title still says ${spokenYear(Number(savedYear))}, a detail easily carried over from last year's file. Cover and saved title give software conflicting clues.`,
    },
    {
        "id": "chapter-impact",
        "label": "Why it matters",
        "chapter": {
            "number": 3,
            "title": "Why it matters"
        },
        "isChapterCard": true,
        "minDuration": 3.5,
        "caption": "Small mistakes can [ripple outwards|purple]. What reaches people seeking your findings?",
        "narration": "Small mistakes can ripple outwards. What reaches people seeking your findings?"
    },
    {
        "id": "search-and-listening",
        "label": "What people receive",
        "caption": "Search may show the [wrong year|red]. People listening may miss the chart or hear steps out of order.",
        "narration": "Search may show it as last year's report. Someone listening may miss the chart or hear steps in the wrong order."
    },
    {
        "id": "chatbots-and-reach",
        "label": "What AI may pass on",
        "caption": "An AI chatbot may [invent an answer|red] from incomplete information. Your finding reaches fewer people, or arrives with a different meaning.",
        "narration": "An AI chatbot may miss chart data or mix up the year. From incomplete information, it may invent an answer, called a hallucination. Your finding reaches fewer people, or arrives with a different meaning."
    },
    {
        "id": "garbage-in-garbage-out",
        "label": "Garbage in, garbage out",
        "caption": "[Garbage in, garbage out.|purple] Missing or misleading information can lead to misleading answers.",
        "narration": "There's an old saying from the early days of computing in the 1950s: garbage in, garbage out. Missing or misleading information can lead to misleading answers.",
        "speak": "There's an old saying from the early days of computing in the nineteen fifties: garbage in, garbage out. Missing or misleading information can lead to misleading answers.",
    },
    {
        "id": "chapter-repair",
        "label": "What you can do",
        "chapter": {
            "number": 4,
            "title": "What you can do"
        },
        "isChapterCard": true,
        "minDuration": 3.5,
        "caption": "Here's what you can do to [help|teal].",
        "narration": "Here's what you can do to help."
    },
    {
        "id": "repair",
        "label": "Repair the meaning",
        "caption": "[Describe the chart.|teal] Order the steps. Keep numbers with labels. Match the title to the cover.",
        "narration": "Start with what you can fix. Describe the chart, put steps in order, keep numbers with labels, and match the saved title to the cover."
    },
    {
        "id": "passport",
        "label": "A passport for wider reach",
        "caption": "Help findings [travel further|purple]: share data, add a clear summary, clickable links and bookmarks to sections.",
        "narration": "Then help findings travel further: share the chart's data, add a clear summary, make links clickable, and bookmark sections. A passport for reuse."
    },
    {
        "id": "check",
        "label": "Check your own PDF",
        "caption": "[Check|teal] your own PDF. A free service from UNDRR and PreventionWeb. All processing stays [private, on your device|teal].",
        "narration": `PDF Signal Check finds problems like these: here, ${fix} to fix and ${check} to check. Check your own PDF. A free service from UNDRR and PreventionWeb. All processing stays private, on your device.`,
        "speak": `PDF Signal Check finds problems like these: here, ${say(fix)} to fix and ${say(check)} to check. Check your own PDF. A free service from U N D R R and Prevention Web. All processing stays private, on your device.`,
        "final": true
    }
];
}
