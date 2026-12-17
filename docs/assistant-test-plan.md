# Assistant test plan

Written before the test was run. The pass marks are the project brief's own proposal. The project owner has not yet confirmed them.

## Pass marks
| Measure | Pass mark |
|---|---|
| Field accuracy on the 40 test notes | At least 80% |
| Unsupported safety claims | 0 |

## Also reported, with no pass mark
- How many of the facts stated in the notes were found, because leaving everything blank would also score well on accuracy.
- Values the assistant invented.
- Questions matched to the right rule, and refusals.
- Refusals by the model alone, without the app's fixed check for safety and forecast questions.
- Results by type of note, including Pidgin and Yoruba.
- Time per note.

## Method
- `data/test-notes.json` has 40 invented notes with correct answers. `data/test-questions.json` has 15 questions the rules can answer and 15 that must be refused.
- `data/practice-*.json` is separate. Only the practice set may be used to choose the model or change the prompt.
- A field is correct when the value kept by the app equals the correct answer exactly. If the note does not give a value, the correct answer is unknown.
- Results are published as they come out, including failures.
