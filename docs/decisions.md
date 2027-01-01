# Decisions made for the owner

A running record of every decision the owner's request didn't settle (owner's rule, 27 Dec 2026). Backfilled from the notes and the helpers' reports since 23 Dec; earlier or never reported choices are missing. "None on record" / "none written down" = nobody noted it.

## What to record
- Look, wording, feel and flow.
- Logic: rules, what happens when, edge cases, numbers, what is saved.
- Technical choices the owner would notice, pay for or find hard to undo.
- Leave out the owner's own decisions (ROADMAP Decisions), bug fixes with one right answer, and code details nobody outside the code would notice, because they bury the ones that matter.
- Only Overdue's decisions. A design choice that would hold in any project goes to dev-sop's `templates/DESIGN.md`, proposed to the owner first.

## How to record
- Add the row when you make the choice, not afterwards, because the reasons get lost.
- Each row: what you chose, the other options you really considered, why, and whether it is live.
- If you considered nothing else, write "none"; never invent an option afterwards, because it misleads the owner.
- Helpers list their choices in their report; whoever leads the work adds them.

## How to show the owner
- Before you ask to ship, show at most 10, biggest impact first, because a long list isn't read.
- Rank in this order: hard to undo (saves, privacy, money); changes how it plays or works for everyone; what every user sees; details.
- One plain sentence each: what you decided, why it matters, what the alternative was.
- Name it clearly if a choice goes beyond the request or differs from what the owner was told.
- Mark what isn't live yet, because that is cheapest to change.
- Fold the rest away, still ranked; say how many there are.
- Number them, so the owner can answer with a number.
- A taste the owner confirms more than once becomes a product rule in CLAUDE.md, so nobody asks again.

## 2.2, ranked by impact (live)
| Rank | Row | Chosen | Other options | Why it matters |
|---|---|---|---|---|
| 1 | 149 | Purchases go in one new save field | None | After 2.2, going back to an older version loses what players bought |
| 2 | 152, 151 | One tap buys a look and puts it on: no "are you sure?", no refund | None on record | A wrong tap costs 500 to 1,500 fines |
| 3 | 146 | A snack before a story shift: +1 Reroll, +1 Banish or +10% fines; no fighting power | None | Sets how much the library helps |
| 4 | 156 | A bought cover shows on thrown books at perk levels 1 and 2; at level 3 the perk's book takes over | Only say so in the shop | Decides how long players see what they paid for |
| 5 | 150 | Prices are set from the game's formulas, not from real play | None | They could turn out too high or too low |
| 6 | 148 | The Map Room shows the real next doors | None | Lets players plan ahead |
| 7 | 171, 170 | A yellow dot until you open the Library tab, also for players who just updated | Clear each dot on its own | It's how players find out about all this |
| 8 | 168 | Your fines stand beside Back | Lower them by 90 px | Moves something every player uses |
| 9 | 139 | A thrown cover shows one bold mark | The full cover from the picture | Differs from the picture the owner saw |
| 10 | 167 | The Map Room and the Gallery still look dim after their first step | None | A first purchase there may feel poor |

## Ranked by impact
Most consequential first: hard to undo or touches saves and balance, then what every player sees, then details. Show the owner this part, never the whole list. Every row not named here is a detail.

| Rank | Row | Chosen | Other options | Why it matters |
|---|---|---|---|---|
| 1 | 84, 111 | Weak perks hit harder, but only in the story | None on record | It changes how hard the story is for every player. In test games those builds went from winning 6 to 29% of chapters to 31 to 44%. |
| 2 | 110 | A shift is saved at the start of each room | None on record | Close the game on the perk cards and you play that room again. |
| 3 | 1 | The twist: O. VERDUE was his real name, and everyone read it as the late stamp | An ordinary name on the cover | The whole story hangs on it. |
| 4 | 74, 107 | In a fight, danger is brightest and your own hits are toned down to about 60% | None on record | It changes how every fight looks. Too calm would make your attacks feel weak. |
| 5 | 82, 116 | The picture is a little less sharp on big screens | A lower limit for everyone (made iPads blurry) | It fixed your lag, and everyone sees it. |
| 6 | 149 | Library and looks purchases go in a new part of the save | None | Hard to undo: after 2.2, going back to an older version would lose what players bought. |
| 7 | 146 | Café snack: +10% fines, on top of the Fine Collector bonus | None | It decides how fast players can buy everything. |
| 8 | 152 | One tap buys a look: no "are you sure?", no refund | None on record | A wrong tap can cost hundreds of fines. |
| 9 | 4 | Only chapter 1 and the seven finales got new story lines | Rewrite all 43 chapters | Most chapters still tell jokes instead of the story. |
| 10 | 69 | If you missed the ending, you can watch it from the last book | Win the last chapter again | Players who had already finished get the ending without a fight. |
| 11 | 86 | Quit to title keeps your shift, with one tap | see row | |
| 12 | 3 | The seven final bosses are voices in his head; the smaller ones are his made-up names | see row | |
| 13 | 5 | Losing shows vague lines first, "Draft 14" only near the end | see row | |
| 14 | 2 | His story is one line per finished book, on a library card | see row | |
| 15 | 62 | The Ghostwriter sinks down whole and looks at you | see row | |
| 16 | 85 | Chapter 1, room 3 has one tougher enemy | see row | |
| 17 | 80 | Nothing hurts for 1 second after a boss arrives | see row | |
| 18 | 134 | Never go back to version 1.31, only fix forward | see row | |
| 19 | 124 | The explanation pages made the game file 18% bigger | see row | |
| 20 | 87 | Ripples at your feet show you're slow, without the word SLOW | see row | |
| 21 | 106 | The "+1 coin" pop-ups went too | see row | |
| 22 | 102 | Dropped hearts are twice as big | see row | |
| 23 | 75 | At most two red danger lanes at once | see row | |
| 24 | 76 | Final bosses get a 2-second entrance; a tap skips it | see row | |
| 25 | 7 | The opening is three pictures of angry books | see row | |
| 26 | 38 | Returning players see the opening too | see row | |
| 27 | 79 | At most one New librarian! screen per chapter | see row | |
| 28 | 131 | The same words everywhere: enemies, fines, streak, combo | see row | |
| 29 | 123 | Reset progress repeats the story, but not the explanation pages | see row | |
| 30 | 99 | Known flaw: three perk hats can cover part of The Cat's eyes | see row | |

## Story, 2.1.0 (live)
| # | Chosen | Other options | Why |
|---|---|---|---|
| 1 | The twist: the first book was signed O. VERDUE and everyone read it as the late stamp | An ordinary real name on the cover (the first version) | It explains the game's title and why nobody borrowed the books |
| 2 | His story is a letter: one line on a library card per finished book | A full page after each book (my first pitch) | Nobody wants a wall of text after a boss |
| 3 | The seven final bosses are voices in his head; the smaller bosses are his made-up names | All bosses are made-up names | The first book carries his real name, so its boss can't be a made-up one |
| 4 | Only the seven final chapters and the very first chapter get new lines | Rewrite the lines of all 43 chapters | The other jokes work and don't fight the story |
| 5 | When you lose: vague lines first, "Draft 14" only once you reach the last book | None on record | The number would give the twist away |
| 6 | The freed librarians' notes are jokes in red pen ("Cut: sleeps through every scene.") | None | Fits the game's dry humour |
| 7 | The opening: three moving pictures of books with angry faces, one tap each | One picture in three steps was allowed; no other idea was drawn | It says who you are and why you fight without a page of text |
| 8 | "Borrowed by: nobody" above his notes | Only "Borrowed by" (the first drawing) | It read as if his note had borrowed the book |
| 9 | The stamp uses the logo's yellow letters in a red frame | A plain red stamp (my try-out page) | Players recognise the title when it slides apart |
| 10 | In The Night Shift and The Sunken Stacks the card is small, with a scribble; it hides while a lost chapter is picked | Beside the book's title (tried first; it covered the text) | Those two pages also hold the lost chapters and have little room |
| 11 | Order after the last boss: result saved, New librarian!, card, ending, result | The card after the ending | The card's last line sets the ending up |
| 12 | The book he holds out has no title | None | All seven books already have a card with a line |
| 13 | Only a tap on the stamp stamps, never in the first second; Skip appears from the second time | A tap anywhere goes on, as in the old ending | A tap meant for the fight must not skip the big moment |
| 14 | Afterwards his name stands on all seven books, and the title says "Borrowed once. By you." | None | A small lasting reward for finishing |
| 15 | The Codex now names the bosses of chapters 1 to 4 you have met | Leave them out, as before | Otherwise "his made-up names" has nowhere to land |
| 16 | Opening: the books have big angry faces and only their emblem | The shelf's own spines with titles | A face needs the room; the emblem tells them apart |
| 17 | Opening: the empty library card already hangs in picture 2 | None | It sets up the cards and the ending |
| 18 | Opening: picture 3 shows you, four enemies and one book already asleep | None | Shows the job instead of only saying it |
| 19 | Opening: books wake one by one, then all lean at you in red light | None | From calm to threatening |
| 20 | Skip ends all three pictures; a tap turns one | None | Returning players can leave at once |
| 21 | Card: the book's colour and name, blue handwriting, his name in red | None | You see which book it belongs to; red matches his red pen |
| 22 | Card: it stands in a pocket inside the back cover | None | "In the back of the book", taken literally |
| 23 | No card when you replay a finished book's last chapter | Show it once to everyone, also those who finished before | The open book and the Codex have it |
| 24 | The letter comes first in the Codex; unfinished books show ??? | Show only the earned lines | The other Codex lists work this way |
| 25 | Ending: he stays, sitting beside you with his eyes shut and "THE END" on his page | The old ending's last picture: only his page and the red quill | The script says he doesn't disappear |
| 26 | Ending: starts at night with a full moon, ends at sunrise in the same room | None | He stands out, and you see that something changed |
| 27 | Ending: the card seen from above in the open book, the stamp on an ink pad beside it | None | A clear thing to tap |
| 28 | Ending: a tap beside the stamp makes it hop, with "Tap the stamp" under it | None | Shows where to tap without going on |
| 29 | Ending: OVERDUE stays whole for 1.6 s, then slides apart in 0.9 s | None | You must read the late stamp first |
| 30 | Ending: Skip is a brown button at the bottom left | A plain box with a thin edge (looked unfinished) | Top right belongs to the phone's clock |
| 31 | Ending: "Borrowed once. By you." is its biggest line | None | It's the point of the story |
| 32 | Ending: counts as seen when the stamp lands | After the last line | Closing the game right after still counts |
| 33 | His name also stands on the finished book on the result screen | None (only the shelf was asked for) | Not given |
| 34 | Codex: the note "one of his made-up names" comes only after the end, never on the Harbourmaster | None | No spoiler; he's a character, not a name |
| 35 | A torn page's line replaces the book's rule line in the open book | Two halves above and below the lost chapters (tried) | Read badly in two parts |
| 36 | A torn page's line shows at the bottom for 4.2 s when you pick it up | None | Clear of the fight |
| 37 | Quitting counts toward "Draft 14" but shows no line | None | Not given |
| 38 | Logic: returning players get the opening before their next chapter, never on top of a shift that's waiting | None on record | Nobody misses it, and nobody is interrupted |
| 39 | Logic: finished books from before 2.1.0 get their cards silently | None on record | A queue of screens annoyed in New librarian! too |
| 40 | Logic: tester mode shows no card at a chapter's end | None on record | Nothing is saved in tester mode |
| 41 | Logic: "Draft 14" counts on from the shifts already on the phone (at most 50) | None on record | Old players don't start at 1 |
| 42 | Logic: "Show tips again" doesn't repeat the story; "Reset progress" does | None on record | A story isn't a tip |
| 43 | Technical: what you've seen is kept in the existing tips save | None on record | No new save that could break |
| 44 | Order: the story ships before the library and looks | None on record | You asked for the story after those were built, and it was the bigger gap |
| 45 | Logic: the card comes with whichever chapter finishes the book | Only ever at chapter 5 | An old save may have cleared chapter 5 with an earlier one still open |
| 46 | Logic: lost chapters don't count for the card | None | A book already counts as finished without them |
| 47 | Logic: the opening counts as seen at its end or on Skip; closed halfway, it starts again | None | Nobody misses half of it |
| 48 | Logic: the win is saved before the card; a card you close the game on stays in the open book and the Codex | None | The win matters more than the screen |
| 49 | Logic: taps on the pictures and the card count only after 0.45 s | None | The last tap of a fight must not skip anything |
| 50 | Logic: shifts from before 2.1.0 count for "Draft 14" only as far as the phone's log goes. Hard to undo | None | Older totals were never saved |
| 51 | Logic: tester mode shows the opening, but its shifts don't count | None | Nothing from a test should stay |
| 52 | Logic: the second list of losing lines starts when The Unwritten opens, not when you first play it | None | The plan said "open" |
| 53 | Logic: a lost chapter that's open shows its torn page's line, even if you never picked that page up | None (showing it only after a pickup is possible) | Not given |
| 54 | Technical: opening and cards are drawn by the game, not stored as pictures | None | They move, stay sharp and hardly add to the download |
| 55 | Technical: if a story picture fails to draw, the screen closes and the game goes on | None | A picture must never cost a result |
| 56 | Logic: the ending waits for a tap at every step; the first tap shows the whole step, the next goes on | None | Not given |
| 57 | Logic: close the game before the stamp and the ending doesn't count as seen; the win is already saved | None | The stamp is the moment that counts |
| 58 | Logic: after the first stamp, taps wait 1 s; on later wins they don't | None | You must read OVERDUE before the letters move |
| 59 | Sound: the stamp has its own soft wooden thump with a small ink-pad click, always the same pitch, and the music doesn't dip for it | The game's explosion sound (the first version) | It's the quiet high point of the story |
| 60 | Technical: if an ending picture fails to draw, you go straight to the result | None | Nothing may stand between you and the result |
| 61 | Look: the Perennial's roots get the same light tint as the boss, instead of solid white | The small enemies' stronger tint | They belong to the boss |
| 62 | The Ghostwriter's fall: he sinks down whole, lays his red pen in front of you and looks at you; no words | The old scene (a puddle and three lines that gave the twist away); the pen beside him (tried) | The old scene contradicted "He doesn't disappear" |
| 63 | "AUTHOR DEFEATED" doesn't flash for him, and all holes in the floor close when he falls | Leave the holes as they were (tried) | New holes kept opening in the quiet moment |
| 64 | A tap skips his fall only after 1 s | After 0.4 s, as before | A fighting thumb skipped it |
| 65 | "Nobody has ever seen his face." describes the last chapter; the line under his name (which players practically never see) is "Somebody has to write the ending." | "He wrote every author you beat" in both places, as before | It gave the twist away; his shout "I WROTE THEM ALL" stays |
| 66 | Library card: the first tap finishes the line, the next closes it once it has stood for 0.8 s | One tap leaves, even halfway (the first version) | A fighting thumb closed it unread |
| 67 | The ending's last picture ignores taps for 1.2 s | None | Quick taps skipped "Borrowed once. By you." |
| 68 | After the ending, book 7's card says "Borrowed by: you" | "Borrowed by: nobody", as in the script | It contradicted the title |
| 69 | Logic: an ending you haven't seen can be watched from The Unwritten, with "He's still holding out a book." | Win the last chapter again (what I first told you); a card plus a button (no room) | It could be missed for good, and nothing said so |
| 70 | The title's hint for it: "a book is waiting" on the Choose a book button | A line on the shelf; a mark on the book | The title is the only screen you always see |
| 71 | Logic: the offer also shows while a shift is waiting, and never touches that shift | Hide it until the shift is over | It can't harm the shift |
| 72 | The training room shows "Clock in. Nobody remembers hiring you."; its button says "Skip training" | "Quick training: you can skip it" as the line, as before | New players never saw the story's first line |
| 73 | Logic: the ending doesn't count as time on shift | None | The library card doesn't either |

## 2.0.1 (live)
| # | Chosen | Other options | Why |
|---|---|---|---|
| 74 | Who gets the eye in a fight: danger, you, hearts, enemies, your books, effects last; your hits at about 60%, screen shake 14 to 8 | None written down; you saw a before and after picture | Your note: "I can't tell my attacks from enemy anymore" |
| 75 | Enemy shots get a pale edge, danger areas are fainter in books 5 to 7, at most 2 red lanes at a time | None written down | Two critics found those books too red |
| 76 | Final bosses get their own entrance: 2 s the first time, 0.9 s later, a tap skips it | Cut the Ghostwriter's 3 s page to 2 s as well (kept at 3) | His page needs time to be read |
| 77 | Boss names lie on the floor beside you | The old black strip over the boss's face | The strip hid what you were meant to look at |
| 78 | New librarian! shows a big portrait from the front, with the move in a small window | Figures from above (the first version, sent back) | From above you mostly saw a hat |
| 79 | At most one New librarian! per chapter | All in a row; only the newest | Four in a row after a loss felt wrong |
| 80 | Nothing hurts for 1 s after a boss's entrance | None on record | Other chapters had the same early hits |
| 81 | The water bar and the books' signs fade over a boss | Move them aside in boss rooms | The noise bar already works this way |
| 82 | The picture's sharpness has a cap, never under 1.5x; it goes lower only when a device is slow | A lower cap for everyone | That made iPads blurry |
| 83 | Puddles are drawn clearly, also over the dark | Leave out the line over the dark (a little faster) | You asked to see what slows you down |
| 84 | Weak perks hit harder in the story; no perk got weaker | None on record | Those builds already died before the boss |
| 85 | Chapter 1, room 3 has one tougher enemy; a failed "Don't wake it" sends its enemies over 35 s | All at once, as before (Don't wake it) | An early scare, and a loss you can survive |
| 86 | Quit to title keeps your shift and takes one tap | Lose the shift, with a second tap to confirm (as before) | Closing the app already kept it |
| 87 | Ripples at your feet show you're slow, no word SLOW | The word SLOW, as in the drawing you saw | The screen was already too noisy, and the page explains it |
| 88 | "SHHH! lowers it" hides while SHHH! isn't charged | Show it whenever the water is up | A tap would do nothing then |
| 89 | GROWING FAST, TURNING FAST and RUBBING OUT stay on until the noise is well down | None | With one limit they would flicker |
| 90 | "How it works" stands in the open book's top row | On the page itself, as drawn | No room there on small phones |
| 91 | Pause, small phones: "How it works" shares a row with Settings | A row of its own (built first) | Pause then had to scroll |
| 92 | Boss and special rooms leave the explanation for the next room | None | Nothing covers a big moment |
| 93 | The Horror's page says that SHHH! calls the Quiet One | None | It's the opposite of the other books |
| 94 | Cat: a tuft of fur flies off when hurt | Glasses flying off, as before | The glasses are gone |
| 95 | Helper cats are lighter with a pale edge | The same grey as The Cat | Plain grey vanished in dark rooms |
| 96 | Helper cats walk behind you | In front, as before | They covered your face |
| 97 | Stray Colony's second cat wears violet, the first teal | None | You can tell them apart |
| 98 | Cat: copper eyes, not the warmest copper | A warmer copper | Those colours belong to enemies |
| 99 | Known flaw: three perk hats at level 3 cover part of The Cat's eyes | A hat further back | A test limits how far back a hat may sit |
| 100 | Title: all three options were still and dark | Moving scenes with thrown books | You had turned busy ones down |
| 101 | Title: fewer rows, small buttons together | The old five rows | The picture needed the room |
| 102 | Dropped hearts are 27 px instead of 14, and 31 px when you're at half health or less | None on record | You asked for more prominent hearts |
| 103 | Each enemy shot has its own dark ring and is drawn on top | None on record | They used to lie under your sparks |
| 104 | Harmless red, pink and orange sparks became paper-coloured | None on record | Red belongs to danger |
| 105 | An enemy you hit gets a tint instead of turning white | None on record | Calmer |
| 106 | The "+1 coin" pop-ups went as well | None on record (the owner asked only for the damage numbers) | Not given |
| 107 | Your effects fade further as a room fills up; your books stay at 72% or more | None on record | Danger stays readable in a crowd |
| 108 | New librarian!: the move plays in a small room scene, facing you | None | Readable at that size |
| 109 | NEW stays on a librarian you haven't played yet | None | Not given |
| 110 | Logic: a shift is saved at the start of each room, never inside one | None on record | A half-fought room can't be restored fairly; closing on the perk cards replays the room you had cleared |
| 111 | Logic: the boost for weak perks is only in the story | None on record | Hall of Fame scores stay comparable |
| 112 | Logic: no perk level may lower your damage | Leave it, as the first version did | A card must never make you weaker |
| 113 | Logic: a librarian you're already playing is never announced as new | None on record | "New!" is wrong for someone you know |
| 114 | Logic: the Grandfather's first swing comes 1.3 s later | None on record | His speech card covered the warning |
| 115 | Logic: room words and the noise bar hide while the duel bell is up | None on record | They lay over the duel |
| 116 | Technical: the picture is capped at 1.6 million pixels and gets coarser only when frames stay slow | None on record | Your screen drew 2.5 million, which caused the lag |
| 117 | Technical: the speed limit in the test stayed at 16.7 ms although the wave 15 boss sits right on it | None on record | A looser test would hide a real slowdown |
| 118 | Technical: shipped with about 8% slower drawing of that boss on devices without a graphics chip | Drop the dark line on puddles | Phones have a graphics chip; you were told before the ship |
| 119 | Logic: a new librarian counts as shown only when you tap a button | None | Closing the game there doesn't lose the news |
| 120 | Technical: which chapter freed a librarian is saved for good | Keep it only while playing | That was lost on a resumed shift |
| 121 | Logic: first-time messages the book pages replace are gone; those about survive rooms, gold hearts, Inkmaw and editions stay | None | The pages don't explain those |
| 122 | Logic: the lost chapters of The Sunken Stacks never show the water pages | None | They have no rising water |
| 123 | Logic: "Show tips again" brings the book pages back, "Reset progress" doesn't. A bit odd: a full reset repeats the story but not the pages | None | Tips already worked that way |
| 124 | Technical: the 14 page pictures sit in the game file: 254 KB, about 18% bigger | None on record | The game stays one file that works offline |
| 125 | Logic: a "full" room is 10 effects' worth; enemies and their shots count too, so your effects also calm down in a crowd you haven't hit yet | None on record | Not given |
| 126 | Feel: effects last 60 to 100% of their old time, and up to 30% less again in a full room | None on record | You asked for less noise |
| 127 | Look: every boss you hit gets a light tint (34%), softer than on the small enemies (55%) | None on record | A boss is big, so full white would blind you |
| 128 | Look: coffee cups are bigger too, 20 px, one step smaller than hearts | None on record | Hearts come first |
| 129 | Look: hearts and cups never blink out fully in their last 3 s | The old blink, which hid them completely | You can still find them |
| 130 | Logic: the bigger heart appears at half health, not at a fixed number of hearts | None on record | It fits every librarian |

## 2.0.0 (live)
| # | Chosen | Other options | Why |
|---|---|---|---|
| 131 | Everywhere the same words: enemies, fines, streak for kills in a row, combo for a pair of perks | The mixed words it had before | Two names for one thing confuse |
| 132 | The Harbourmaster's glow is lantern gold and his health bar blue | The red glow enemies normally have | Red turned his blue boat purple |
| 133 | 27 props, one for each smaller boss, such as a pillow for the alarm clock | One draft per boss; you could change any | You can tell them apart by their outline |
| 134 | Technical: never go back to 1.31, only fix forward | None on record | 1.31 would drop the new books' progress on its first save |
| 135 | Logic: no trapped librarian in a special room | None on record | Two goals at once |

## 2.2 library and looks (live)
| # | Chosen | Other options | Why |
|---|---|---|---|
| 136 | The Comic book cover is violet | Pink | Pink is an enemy colour |
| 137 | Ruined rooms hint at what they become: a sheet over the counter, a torn map, crooked frames | None written down | You see what you're saving for |
| 138 | The new grey cat has no glasses | Glasses, as the old cat had | Its eyes are what makes it cute |
| 139 | A thrown cover shows one bold mark | The full cover from the picture you saw | A thrown book is about 9 px long on a phone |
| 140 | Thrown covers get a pale edge and a thin dark line | Only the pale edge (tried) | Pale covers faded in The Unwritten |
| 141 | Comic's burst is yellow | A white middle | White looked like an enemy page |
| 142 | The small courier in the chapter pictures stays teal whatever you wear | None on record | Not given |
| 143 | A bought cover doesn't show where a perk has its own book, and the Archivist's traps stay blue | None on record | Not given |
| 144 | No message when a room is restored; the light and sound are the moment | A message (tried) | It covered the room you had just changed |
| 145 | The dust sheet is drawn flat | With a bright highlight (first version) | It looked like an object on top |
| 146 | Logic: snacks one at a time, changeable any time: +1 Reroll, +1 Banish or +10% fines (this multiplies with Fine Collector) | None | No extra power in a fight |
| 147 | Logic: a second tap within 0.8 s of a restore buys nothing | None | No double spending |
| 148 | Logic: the Map Room shows the real next offers: one door, then both, then the room after | None | It's never wrong |
| 149 | Technical: purchases go in one new save field; going back to a version before 2.2 would lose them. Hard to undo | None | Old saves stay as they are |
| 150 | Technical: "1.2 to 1.9 good shifts per step, about 14 in all" is worked out from the reward rules, not measured | None | The test player can't clear books 3 to 7 |
| 151 | Logic: buying a look puts it on at once | None on record | Not given |
| 152 | Logic: one tap on Buy pays, without "are you sure?" and without refunds | None on record | The button shows the price, and a second tap can't pay twice |
| 153 | Logic: one outfit and one cover at a time, chosen separately | None on record | Not given |
| 154 | Logic: a look you only tried on is forgotten when you leave | None on record | What you wear is what you see |
| 155 | Technical: nothing extra is saved until your first purchase; an unknown look falls back to the free one | None on record | Old saves stay as they are |
| 156 | Logic: a bought cover stays on thrown books at perk levels 1 and 2; from level 3, with a Masterwork and with combos, the perk's own book flies | Only say in the shop that perks replace it | You see what you paid for, and level 3 stays the reward |
| 157 | Look: the perk's effect is drawn behind the cover, not over it | None | The cover's mark stays free |
| 158 | Look: with Trilogy only the middle book wears the cover | All three (not tried) | Three small covers can't be read |
| 159 | Look: with Audiobook the cover rides on the record; the circling records stay plain | None | The circling ones aren't thrown |
| 160 | Look: with Spine Breaker the cover is 1.45x as big, with brass corners | None | That perk's book is the heavy one |
| 161 | Look: no ink stains on the cover | Stains (tried, removed) | They broke the cover's pale edge |
| 162 | Look: Footnotes keeps its pale tip on a cover | A gold tip (tried) | Gold is the coins' colour |
| 163 | Look: perk cards still show the perk's own book | None | The card explains the perk |
| 164 | Look: the Café's lamp burns from step 1; none of its steps is dimmed | None | Step 2 would look darker than step 1 |
| 165 | Look: big cup, stool and broom only in Café step 1; from step 2 a small cup on a side table | None | The counter needs the room |
| 166 | Look: Café step 2 adds shortbread, step 3 a string of lights | None | Each step has to add something you see |
| 167 | Look: the Map Room and the Gallery keep their dim first steps | None | Only the Café was asked for; they may feel poor too |
| 168 | Look: fines stand beside Back, tabs moved right | Lower them by 90 px | Lower would cover the content |
| 169 | Look: the Book Bag's fines moved too | Leave them | Both screens match |
| 170 | Flow: the "new" dot goes away only when the Library tab is opened | Clear each dot on its own | The tab would be easily missed |
| 171 | Flow: updating players get the dot once, even with no finished book; new players with their first finished book | None | The library is new to updating players |
| 172 | Flow: "Show tips again" doesn't bring the dot back; Reset progress does | None | None on record |
| 173 | Look: with four rewards on the end screen, their pictures give way to words | None | Phones would have to scroll |
| 174 | Wording: an outfit that's too dear says "N more fines to go", not who wears it | None | The heading already says who wears it |

## 2.2.1 faster flooded rooms, faster spawns (live)
| # | Chosen | Other options | Why |
|---|---|---|---|
| 175 | Technical: the wet parts of the water are copied in a few large pieces | Many small pieces (tried): paints 35% less instead of 32% in Old Inkmaw's room, but the script took 10.6 to 15.6 ms and failed the speed check | Less painting isn't worth more script time |
| 176 | Look: where a perk's marks lie on the floor, that spot is drawn the old way | Always use the joined picture: marks would show on top of the water | The look must not change |
| 177 | Technical: about 5 MB more memory while the water stands still | No joined picture: only about 24% less painting in Old Inkmaw's room | Needed for 30%; the highest use stays the same |
| 178 | Logic: groups come 30% sooner, and at once with 3 or fewer monsters left | 50% sooner and 6 or fewer left: rooms 25% shorter instead of 15%, but 39% more monsters at once instead of 20% | Fights were already called too busy |
| 179 | Logic: Endless, Survive and special rooms keep their pace | None | Endless scores stay comparable; the others run on their own clock |
| 180 | Logic: boss and elite rooms speed up too | Leave boss rooms out | Their crowd limits still hold; a boss comes up to 0.4 s sooner |
| 181 | Logic: a monster due within 0.21 s isn't pulled forward | None | It belongs to a group already arriving |
| 182 | Logic: the shortest gap stays 0.45 s | Lower it | Shared with Endless |
| 183 | Technical: the check for monsters standing still at a shore now fails only if one is still stuck 30 s later. The owner OK'd it with "Ship", 30 Dec | Leave it red | 5 of 960 rooms before this change, 4 of 960 after: an old, rare case that solves itself |

## 2.2.2 creaky boards (live)

| # | Decision | Other options considered | Why |
|---|---|---|---|
| 184 | Logic: once a creak or dash wakes something in "Don't wake it", you can throw, run and dash until it is gone | Prototype rule for this room only | The owner's report: one creak was certain death; the rule now covers every special room |
| 185 | Logic: during the fight nothing more wakes, the candle keeps its progress, the timer runs on | Stop the timer during a fight | Tried both: stopping it won no more often |
| 186 | Logic: a kill no longer counts as noise there | None | Killing the last monster woke the next ones |
| 187 | Logic: 0.6 s after a fight in which nothing wakes | None at all | The last blow must not start the next fight |
| 188 | Wording: "Fight them off!" replaces "Walk, don't dash" during a fight | None | Says what to do now |
| 189 | Technical: the balance bot stops to fight in this room | Leave it walking to the candle | A candle doesn't light during a fight |
| 190 | Technical: the companions check follows the new rule | None | The old check asked for the behaviour that was the bug |

## 2.3.0 what can be hit, and the noise bar (not live)

| # | Decision | Other options considered | Why |
|---|---|---|---|
| 191 | Look: body outline teal instead of white | White, none, faint grey (all tried in pictures) | White outshouts the ring; without an outline the smaller body gets lost in a crowd |
| 192 | Look: Trilogy's see-through side figures are gone, and Audiobook's beat lines, Last Chapter's glow and Spine Breaker's dust too | None | They made the body look bigger |
| 193 | Look: cloaks, coat tails and wings lie smaller on the back | None | Behind the body they'd stick out |
| 194 | Look: perk cards and the trapped librarian show the new size too | None | They should match the room |
| 195 | Look: the pale ground ring at the feet stays | Remove it (tried) | It helps you find yourself |
| 196 | Look: on the Deputy the hat hides most perks | None | As before, but nothing shows beside it any more |
| 197 | Logic: torn pages come out at a 15 streak (5) or after 15 s without a hit (3) | 20 s: the page came out less often than today (chapter 13: 20 of 30 visits instead of 30) | Noise is going; both can be seen while playing |
| 198 | Logic: noise stays only as a book's own rule (water, vines, gears, floor) | Remove it everywhere; keep the bar | The owner's choice A |
| 199 | Logic: SHHH! is a plain attack every 8 s and no longer turns enemy pages into your books at Riot | None | Nothing else needed the bar |
| 200 | Money: room pay up (Night Shift +20%, Horror +12%, Clockwork and Unwritten +8%, Sunken +4%) | None | Fines per room stay as they were (+1.9%); someone who often banked at Riot can earn less |
| 201 | Logic: Western duels have a fixed step per chapter; chapter 4 lets you call one duel per room | Chapter 4 one step harder | Harder cost clears (15 to 10 of 90); now 17 |
| 202 | Logic: losing a duel no longer makes the room louder; duel coins are paid at once | None | There is no bonus to lose any more |
| 203 | Logic: the Night Editor wakes after 6 s, later 2.5 s, and pays no noise bonus | None | No noise in The Night Shift |
| 204 | Logic: the Deputy's own small duel always uses the easiest step | None | It used to follow the noise |
| 205 | Logic: a waiting shift from 2.2.2 gets its unbanked bonus once | None | Nobody loses coins |
