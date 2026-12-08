# One surface system (William, 7 Dec 2026)

William: "we need to look at modals stacking on top of eachother ... ideally in certain places we
would just add the new actions onto that current modal, either extend or take over the current
space with new actions for simple things like discard. for more complicated secondary modals then
we have to think of a better solution", then "on web we move as much into side bar forms instead of
modals as we can. edit/create things can be side bar etc as we currently have 2 systems in place".

The system (`frontend/src/components/ui/surface*.ts(x)`):

- **A surface** is a drawer on the web's right (`SidePanel`), a modal in its middle (`ModalSheet`)
  or a phone's bottom sheet (either, and `BottomSheet`). Opened inside another surface, any of them
  is a **view pushed over it** (`SurfaceView`): it takes over the same frame, its kicker the way
  back naming the view under it ("‹ Start a battle"); Back or Escape returns to that view as it was
  left, and the × closes the whole stack, newest first (a dirty form asks before it goes).
- **A yes/no question** raised inside a surface (`ConfirmDialog`) is its footer in place: the
  question, its line, No then Yes (danger where lossy); Escape or No answers no, a refusal stays in
  it. From a plain page it is still a small modal.
- **Create and edit forms are side panels on the web**; a centered modal is kept for a short read,
  a choice or a confirm raised from a page.
- The footer sits at the frame's foot on the frame's own ground: no band under it. The forced
  min-height of a dialog stacked on another (`useStackHeight`) is gone with the stacking.

## Surfaces that opened over another (each now a pushed view or a question in place)

| Where | Opened over it | Now |
| --- | --- | --- |
| Start a battle | Who plays whom (`PairingsSheet`) | view |
| Start a battle | View scenario (`ScenarioSheet` from `ScenarioField`) | view |
| Battle's Rules sheet | Scenario (`ScenarioSheet`) | view |
| Hire drawer | Hire (`HireDialog`) | view |
| Hire drawer | Add new (`HirelingProfileFormDialog`), then Hire | view, then the hire view |
| Store | Add item (`ItemFormDialog` from `StoreFilters`) | view |
| Workshop warband Settings | Heraldry (`HeraldryCard` → `HeraldryDialog`) | view (Settings no longer closes first) |
| Campaign rules / charts / map rules modals | Edit a rule or chart (`RuleActions` → `EditCampaignRuleDialog`, `CampaignChartDialog`) | view |
| Trade locations panel | Add or edit a group or place (`LocationTree` → `LocationGroupDialog`, `LocationDialog`) | view |
| Make a list | Import a list by code (`ImportCodeDialog`) | view |
| Stash | A creature's Recruit (`MakeHenchmenSheet`) | view |
| Any catalogue form (`CatalogueFormDialog`) | Discard changes?, Delete / Remove, Revert to book | question in place |
| Rule, chart and house rule forms | Discard changes?, Delete | question in place |
| Location form; a district's form on a phone | Discard changes?, Remove | question in place |
| Template editor | Discard changes?, Revert, Delete (`EditorActions`) | question in place |
| Scenario form | Discard changes? | question in place |
| Unit edit sheet (phone) | Discard changes? | question in place |
| Trade panel | Cancel this trade? | question in place |
| Trade locations panel | Delete a place or group, Visit (`LocationTree`, `LocationVisit`) | question in place |
| Chat drawer | Remove message (`ChatMessageItem`) | question in place |
| Heraldry editor | Take down (new: it asks first) | question in place |
| Post battle's Lock in (`AftermathNav`, the page's own bar) | Lock in your injuries? | question in place of the bar |

Any other surface or confirm rendered inside a surface takes the same path without code of its own.

## Web modals that create or edit, now side panels

- Catalogue forms through `CatalogueFormDialog`: items, skills, skill groups, spells, specials,
  beasts, hired swords, dramatis personae (and the races' inline form stays inline).
- Campaign rules: Edit the rule (`EditCampaignRuleDialog`), Add a rule (`AddCampaignRuleDialog`),
  the chart form (`CampaignChartDialog`), Edit the house rule (`EditHouseRuleDialog`), Common rules
  (`CommonRulesSheet`).
- Locations (`LocationDialog`, `LocationGroupDialog`) and encampments (`EncampmentDialog`,
  `EncampmentGroupDialog`).
- Scenarios: Add a scenario (`ScenarioFormDialog`), Add scenario from the catalogue
  (`AddScenarioDialog`).
- The warband: Advance (`AdvanceDialog`), Add rule (`AddRuleDialog`), Heraldry (`HeraldryDialog`),
  Hire (`HireDialog`), Make a list (`MakeTemplateDialog`), camp's Sell, Recruit henchmen
  (`SellDialog`, `VeteransDialog`) and a creature's Recruit (`MakeHenchmenSheet`).
- The workshop: New warband, New warband list, Import by code, Warband settings.
- The campaign: Start a battle / Report a result, Start a new campaign, Join a campaign, Change the
  result, Post a bounty, Claim a bounty, Feedback/Bug Report.
- The battle screen: Log a kill, Add a unit, Add a creature group, Edit stats, a unit's Note,
  Battle notes.

The unit edit forms stay as they were: inline in the open card on the web, a bottom sheet on a
phone (never a web modal).

## Kept as centered modals on the web (a short read, a choice or a confirm from a page)

- Reads: the warband header's Units, Record, Gold and Rating windows; Warband rules; Campaign rules,
  Charts and Map rules (each row's own modal, William, 19 Nov 2026); a plot's details; a scenario
  (`ScenarioSheet`) from the battle or an invitation; the battle's Rules and Gear sheets; Roster
  (`CampaignPlayersDialog`); Invite a player (the join code).
- Choices and confirms from a page: Choose a plot (a picker), Who won? and Confirm the results, How
  did it go? and End the fight for everyone, Start round N?, Delete your account, and every
  `ConfirmDialog` raised with no surface open (Start the campaign, the Settings page's, ...).
- Tools: the battle menu, Ranged / Melee, the Random happenings roll.
