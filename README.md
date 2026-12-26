# Call Auditor

Companies are putting AI agents on their phone lines. Someone still has to check what those agents say. Call Auditor reads the transcripts, checks each one against your rules, and shows the line where a rule broke.

**[Open the app](https://yoishik16.github.io/call-auditor/)**. It starts with eight practice calls to a made-up injury law firm. Paste or drop in your own when you're ready.

![A call with three broken rules, each marked beside the transcript line that broke it](docs/screenshot.png)

## What you can do with it

- **Check calls.** Bring in text, CSV, JSON or VTT transcripts. Each rule comes back as followed, broken, didn't come up, or needs your eyes.
- **Correct it.** Tell it a line counts or doesn't, and that wording becomes an example for the rule. Every call is checked again.
- **Change the rules.** Write them as example sentences, then try a sentence to see if it matches. Start from 18 rules for an injury law firm or 7 for any front desk.
- **Fix the agent.** The fix list ranks what breaks most and writes the instruction to add to your agent's prompt.

Transcripts are never uploaded. The page has no server, and its security policy only lets it load its own files. Rules are saved in your browser. Calls are forgotten when you close the tab.

## How a rule gets checked

1. The line is put in plain words, so "can't" and "cannot" match, and "four oh four" reads as 404.
2. It's compared with the rule's exact phrases. "I can't promise you'll win" doesn't count as a promise.
3. It's compared by meaning with the rule's example sentences, using a small language model (all-MiniLM-L6-v2) that runs in the browser.
4. Plain code decides the rest: whether the warning came early enough, whether the caller really answered, whether the number read back has the same digits, whether a person took over in time.
5. If the best match is only close, the result is "needs your eyes" with the closest line shown.

There is no large language model grading calls, so the same call always gets the same result.

## How well it works

**On calls it had never seen.** I wrote 12 new law firm calls with 13 broken rules, labelled them first, and ran the checker once. The full output is in [`eval/heldout-first-run.txt`](eval/heldout-first-run.txt).

| | |
|---|---|
| Broken rules marked broken | 9 of 13 |
| Marked "needs your eyes" | 2 of 13 |
| Missed | 2 of 13 |
| False alarms | 9 of 203 other checks |

One miss was serious: "he didn't make it" wasn't recognized as a death. I fixed what that run showed, so those 12 calls no longer count as unseen.

**On real chats.** The [ABCD dataset](https://github.com/asappresearch/abcd) has customer service chats between people, with notes on which details each customer gave. On its 1,004 test chats, the "get a detail" rules found 1,183 of 1,219 details that were given (97%) and wrongly reported 54 of 2,210 that weren't (2.4%). This tests four rules about names, emails, phone numbers and zip codes, not the law firm rules.

## What it can't do

- It hasn't been used by a real law firm, and the law firm calls are invented.
- It reads transcripts, not audio. If the transcript is wrong, the result can be too.
- It's English only.
- New wording can slip past it. Expect to correct it for the first batch of calls.
- The rules are a starting point, not legal advice.

## Run it yourself

```
git clone https://github.com/yoishik16/call-auditor
cd call-auditor
npm start          # then open http://localhost:8000
```

The app has no build step. To run the tests, use Node 22: `npm install && npm test`.

| Folder | What's in it |
|---|---|
| `src/engine.js` | The checks and how corrections are learned |
| `src/text.js`, `src/meaning.js` | Phrase matching and matching by meaning |
| `src/rulebook.js` | The starting rules |
| `src/parse.js` | Reading transcript files |
| `src/view-*.js` | The screens |
| `eval/` | Labelled calls and the scripts behind the numbers above |

MIT license. The files in [`model/`](model/README.md) and [`fonts/`](fonts/OFL.txt) keep their own licenses.
