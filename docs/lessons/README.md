# Lessons

One page per study session. Open a file in a browser. The order and what is still to come:
[LEARNING-ROADMAP.md](../overview/LEARNING-ROADMAP.md). Each page says which version of the code it was checked against.

| Page                        | About                                                                                              |
| --------------------------- | -------------------------------------------------------------------------------------------------- |
| `00-big-picture.html`       | You move a cube and a friend sees it move: every part between them                                 |
| `01-startup.html`           | What runs when the site opens: pages, build and test settings, test hooks                          |
| `services-and-secrets.html` | Reference page: every outside service, why it and not another, every secret, and animated journeys |

`lesson.css` and `terms.js` (term pop-up, word list) are shared. A page uses one of two players: `stage.js` with
`stage.css` (detailed: two screens, live values, code, situations; data in `<page>-stage-data.js`, as lesson 1 does)
or `lesson.js` (simple boxes; the page defines `BOXES` and `STEPS`).
