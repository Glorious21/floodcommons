# Governance (proposed)

**Status: draft proposal. None of the groups, roles or agreements below exist yet.** The developers wrote this draft from the project brief. The project owner's own governance document has not been received and will replace this one. Nothing here has been agreed with the Ago-Egun community.

## 1. Aim
Households should decide what happens to information about their homes. The community, not the software team, should decide how shared information is used.

## 2. What the app does today
| Control | Today |
|---|---|
| Consent | Nothing is saved or evaluated until the person agrees. |
| Storage | Records stay in one browser on one device. There is no server and no account. |
| Correct and delete | The person using the device can change or delete any record. |
| Sharing levels | Private, Community and Public can be chosen, but nothing is shared. They show how sharing could work. |
| Public preview | Shows one broad area and hides counts below 5. |
| Assistant | Optional. It runs on the person's own computer and suggests answers that a person must approve. |

Records are not encrypted. Anyone who can use the device and browser can open them.

## 3. Proposed roles
| Role | Would do | Would not do |
|---|---|---|
| Household | Give or withdraw consent, choose the sharing level, correct and delete its record | |
| Community council | Agree the rules for sharing, approve or refuse uses of shared data, hear complaints | See a private record |
| Community data steward | Look after shared records, approve support access, keep the access log | Change a household's choice |
| Field worker | Record answers with the household present and with its consent | Keep copies |
| Rule reviewer | A qualified professional who checks rules before they are marked as reviewed | See household records |
| Technical lead and engineers | Maintain the software | See household records by default |

How people would be chosen, for how long and how they could be replaced is for the community to decide.

## 4. Proposed sharing levels
- **Private:** only the household. This would be the starting level.
- **Community:** people approved under rules the community has agreed.
- **Public:** totals for a broad area. Never a house, its answers or its location.

A household could move to a more private level at any time. Copies already used in published totals could not be recalled, and people would need to be told this before they choose.

## 5. Consent
Consent would be asked for in a language the person is comfortable with, for a stated purpose, separately from any service. Saying no would not affect access to help. A new purpose would need new consent.

## 6. Correction and deletion
Households could correct or delete their record at any time. If records are ever stored away from the device, deletion would need to cover every copy, within a period the community agrees.

## 7. Changing the rules
1. Anyone can question a rule.
2. A change is written in `rules/adaptation-rules.yaml`, with its reason and source.
3. A qualified professional reviews it.
4. Only then is the rule marked `reviewed: true`.

Today every rule is marked `reviewed: false`.

## 8. The assistant
- It would stay optional and run on a local computer.
- It suggests and explains. The rules file decides which options appear.
- A person approves every value it suggests.
- Test results, including failures, are published in `docs/assistant-evaluation.md`.

## 9. Support access in a real deployment
Engineers and the technical lead would have no access to household records by default. Access for support would need the community data steward's approval, and would be time-limited, logged and covered by a confidentiality agreement.

## 10. Before any real household data is used
- [ ] The community has agreed its own version of this document.
- [ ] The council and steward have been chosen.
- [ ] A qualified professional has reviewed the rules.
- [ ] Nigerian data protection requirements have been checked by someone qualified to do so.
- [ ] Records are encrypted, and there is a plan for lost devices.
- [ ] Consent wording has been tested with residents.
