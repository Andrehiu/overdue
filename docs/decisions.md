# Decisions made for the owner

A running list (owner's rule, 27 Dec 2026, widened the same day from taste to all choices). A row goes in when a planner, coder or artist settles something the owner's request left open:
- **Look and wording**, **feel and flow**;
- **Logic**: rules, what happens when, edge cases, numbers, what is saved;
- **Design and technical choices** the owner would notice, pay for or find hard to undo (speed, saves, order of work).
Left out: choices the owner made, plain bug fixes with one right answer, and code details nobody outside the code would notice.
"None" = the maker says nothing else was considered. "None on record" / "none written down" = nobody noted it. Never invent an option afterwards.
Backfilled on 27 Dec from the notes and the helpers' reports since 23 Dec; choices made before that, or never reported, are missing.

## Story, 2.1.0 (not live, easy to change)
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
| 12 | Players who already beat the game see his name only after winning again | Show it at once, read from finished chapters (my plan) | The twist would be spoiled |
| 13 | The book he holds out has no title | None | All seven books already have a card with a line |
| 14 | Only a tap on the stamp stamps, never in the first second; Skip appears from the second time | A tap anywhere goes on, as in the old ending | A tap meant for the fight must not skip the big moment |
| 15 | Afterwards his name stands on all seven books, and the title says "Borrowed once. By you." | None | A small lasting reward for finishing |
| 16 | The Codex now names the bosses of chapters 1 to 4 you have met | Leave them out, as before | Otherwise "his made-up names" has nowhere to land |
| 17 | Opening: the books have big angry faces and only their emblem | The shelf's own spines with titles | A face needs the room; the emblem tells them apart |
| 18 | Opening: the empty library card already hangs in picture 2 | None | It sets up the cards and the ending |
| 19 | Opening: picture 3 shows you, four enemies and one book already asleep | None | Shows the job instead of only saying it |
| 20 | Opening: books wake one by one, then all lean at you in red light | None | From calm to threatening |
| 21 | Skip ends all three pictures; a tap turns one | None | Returning players can leave at once |
| 22 | Card: the book's colour and name, blue handwriting, his name in red | None | You see which book it belongs to; red matches his red pen |
| 23 | Card: the line writes itself in 1.4 s, one tap leaves even halfway | First tap finishes the line, second leaves | One tap should be enough |
| 24 | Card: it stands in a pocket inside the back cover | None | "In the back of the book", taken literally |
| 25 | No card when you replay a finished book's last chapter | Show it once to everyone, also those who finished before | The open book and the Codex have it |
| 26 | The letter comes first in the Codex; unfinished books show ??? | Show only the earned lines | The other Codex lists work this way |
| 27 | Ending: he stays, sitting beside you with his eyes shut and "THE END" on his page | The old ending's last picture: only his page and the red quill | The script says he doesn't disappear |
| 28 | Ending: starts at night with a full moon, ends at sunrise in the same room | None | He stands out, and you see that something changed |
| 29 | Ending: the card seen from above in the open book, the stamp on an ink pad beside it | None | A clear thing to tap |
| 30 | Ending: a tap beside the stamp makes it hop, with "Tap the stamp" under it | None | Shows where to tap without going on |
| 31 | Ending: OVERDUE stays whole for 1.6 s, then slides apart in 0.9 s | None | You must read the late stamp first |
| 32 | Ending: Skip is a brown button at the bottom left | A plain box with a thin edge (looked unfinished) | Top right belongs to the phone's clock |
| 33 | Ending: "Borrowed once. By you." is its biggest line | None | It's the point of the story |
| 34 | Ending: counts as seen when the stamp lands | After the last line | Closing the game right after still counts |
| 35 | His name also stands on the finished book on the result screen | None (only the shelf was asked for) | Not given |
| 36 | Codex: the note "one of his made-up names" comes only after the end, never on the Harbourmaster | None | No spoiler; he's a character, not a name |
| 37 | A torn page's line replaces the book's rule line in the open book | Two halves above and below the lost chapters (tried) | Read badly in two parts |
| 38 | A torn page's line shows at the bottom for 4.2 s when you pick it up | None | Clear of the fight |
| 39 | Quitting counts toward "Draft 14" but shows no line | None | Not given |
| 40 | Logic: returning players get the opening before their next chapter, never on top of a shift that's waiting | None on record | Nobody misses it, and nobody is interrupted |
| 41 | Logic: finished books from before 2.1.0 get their cards silently | None on record | A queue of screens annoyed in New librarian! too |
| 42 | Logic: tester mode shows no card at a chapter's end | None on record | Nothing is saved in tester mode |
| 43 | Logic: "Draft 14" counts on from the shifts already on the phone (at most 50) | None on record | Old players don't start at 1 |
| 44 | Logic: "Show tips again" doesn't repeat the story; "Reset progress" does | None on record | A story isn't a tip |
| 45 | Technical: what you've seen is kept in the existing tips save | None on record | No new save that could break |
| 46 | Order: the story ships before the library and looks | None on record | You asked for the story after those were built, and it was the bigger gap |
| 47 | Logic: the card comes with whichever chapter finishes the book | Only ever at chapter 5 | An old save may have cleared chapter 5 with an earlier one still open |
| 48 | Logic: lost chapters don't count for the card | None | A book already counts as finished without them |
| 49 | Logic: the opening counts as seen at its end or on Skip; closed halfway, it starts again | None | Nobody misses half of it |
| 50 | Logic: the win is saved before the card; a card you close the game on stays in the open book and the Codex | None | The win matters more than the screen |
| 51 | Logic: taps on the pictures and the card count only after 0.45 s | None | The last tap of a fight must not skip anything |
| 52 | Logic: shifts from before 2.1.0 count for "Draft 14" only as far as the phone's log goes. Hard to undo | None | Older totals were never saved |
| 53 | Logic: tester mode shows the opening, but its shifts don't count | None | Nothing from a test should stay |
| 54 | Logic: the second list of losing lines starts when The Unwritten opens, not when you first play it | None | The plan said "open" |
| 55 | Logic: a lost chapter that's open shows its torn page's line, even if you never picked that page up | None (showing it only after a pickup is possible) | Not given |
| 56 | Technical: opening and cards are drawn by the game, not stored as pictures | None | They move, stay sharp and hardly add to the download |
| 57 | Technical: if a story picture fails to draw, the screen closes and the game goes on | None | A picture must never cost a result |
| 58 | Logic: the ending waits for a tap at every step; the first tap shows the whole step, the next goes on | None | Not given |
| 59 | Logic: close the game before the stamp and the ending doesn't count as seen; the win is already saved | None | The stamp is the moment that counts |
| 60 | Logic: after the first stamp, taps wait 1 s; on later wins they don't | None | You must read OVERDUE before the letters move |
| 61 | Look and feel: no new sounds; the stamp uses the game's explosion sound | None | Not given |
| 62 | Technical: if an ending picture fails to draw, you go straight to the result | None | Nothing may stand between you and the result |

## 2.0.1 (live)
| # | Chosen | Other options | Why |
|---|---|---|---|
| 63 | Who gets the eye in a fight: danger, you, hearts, enemies, your books, effects last; your hits at about 60%, screen shake 14 to 8 | None written down; you saw a before and after picture | Your note: "I can't tell my attacks from enemy anymore" |
| 64 | Enemy shots get a pale edge, danger areas are fainter in books 5 to 7, at most 2 red lanes at a time | None written down | Two critics found those books too red |
| 65 | Final bosses get their own entrance: 2 s the first time, 0.9 s later, a tap skips it | Cut the Ghostwriter's 3 s page to 2 s as well (kept at 3) | His page needs time to be read |
| 66 | Boss names lie on the floor beside you | The old black strip over the boss's face | The strip hid what you were meant to look at |
| 67 | New librarian! shows a big portrait from the front, with the move in a small window | Figures from above (the first version, sent back) | From above you mostly saw a hat |
| 68 | At most one New librarian! per chapter | All in a row; only the newest | Four in a row after a loss felt wrong |
| 69 | Nothing hurts for 1 s after a boss's entrance | None on record | Other chapters had the same early hits |
| 70 | The water bar and the books' signs fade over a boss | Move them aside in boss rooms | The noise bar already works this way |
| 71 | The picture's sharpness has a cap, never under 1.5x; it goes lower only when a device is slow | A lower cap for everyone | That made iPads blurry |
| 72 | Puddles are drawn clearly, also over the dark | Leave out the line over the dark (a little faster) | You asked to see what slows you down |
| 73 | Weak perks hit harder in the story; no perk got weaker | None on record | Those builds already died before the boss |
| 74 | Chapter 1, room 3 has one tougher enemy; a failed "Don't wake it" sends its enemies over 35 s | All at once, as before (Don't wake it) | An early scare, and a loss you can survive |
| 75 | Quit to title keeps your shift and takes one tap | Lose the shift, with a second tap to confirm (as before) | Closing the app already kept it |
| 76 | Ripples at your feet show you're slow, no word SLOW | The word SLOW, as in the drawing you saw | The screen was already too noisy, and the page explains it |
| 77 | "SHHH! lowers it" hides while SHHH! isn't charged | Show it whenever the water is up | A tap would do nothing then |
| 78 | GROWING FAST, TURNING FAST and RUBBING OUT stay on until the noise is well down | None | With one limit they would flicker |
| 79 | "How it works" stands in the open book's top row | On the page itself, as drawn | No room there on small phones |
| 80 | Pause, small phones: "How it works" shares a row with Settings | A row of its own (built first) | Pause then had to scroll |
| 81 | Boss and special rooms leave the explanation for the next room | None | Nothing covers a big moment |
| 82 | The Horror's page says that SHHH! calls the Quiet One | None | It's the opposite of the other books |
| 83 | Cat: a tuft of fur flies off when hurt | Glasses flying off, as before | The glasses are gone |
| 84 | Helper cats are lighter with a pale edge | The same grey as The Cat | Plain grey vanished in dark rooms |
| 85 | Helper cats walk behind you | In front, as before | They covered your face |
| 86 | Stray Colony's second cat wears violet, the first teal | None | You can tell them apart |
| 87 | Cat: copper eyes, not the warmest copper | A warmer copper | Those colours belong to enemies |
| 88 | Known flaw: three perk hats at level 3 cover part of The Cat's eyes | A hat further back | A test limits how far back a hat may sit |
| 89 | Title: all three options were still and dark | Moving scenes with thrown books | You had turned busy ones down |
| 90 | Title: fewer rows, small buttons together | The old five rows | The picture needed the room |
| 91 | Dropped hearts are 27 px instead of 14, and 31 px when you're at half health or less | None on record | You asked for more prominent hearts |
| 92 | Each enemy shot has its own dark ring and is drawn on top | None on record | They used to lie under your sparks |
| 93 | Harmless red, pink and orange sparks became paper-coloured | None on record | Red belongs to danger |
| 94 | An enemy you hit gets a tint instead of turning white | None on record | Calmer |
| 95 | The "+1 coin" pop-ups went as well | None on record (the owner asked only for the damage numbers) | Not given |
| 96 | Your effects fade further as a room fills up; your books stay at 72% or more | None on record | Danger stays readable in a crowd |
| 97 | New librarian!: the move plays in a small room scene, facing you | None | Readable at that size |
| 98 | NEW stays on a librarian you haven't played yet | None | Not given |
| 99 | Logic: a shift is saved at the start of each room, never inside one | None on record | A half-fought room can't be restored fairly; closing on the perk cards replays the room you had cleared |
| 100 | Logic: the boost for weak perks is only in the story | None on record | Hall of Fame scores stay comparable |
| 101 | Logic: no perk level may lower your damage | Leave it, as the first version did | A card must never make you weaker |
| 102 | Logic: a librarian you're already playing is never announced as new | None on record | "New!" is wrong for someone you know |
| 103 | Logic: the Grandfather's first swing comes 1.3 s later | None on record | His speech card covered the warning |
| 104 | Logic: room words and the noise bar hide while the duel bell is up | None on record | They lay over the duel |
| 105 | Technical: the picture is capped at 1.6 million pixels and gets coarser only when frames stay slow | None on record | Your screen drew 2.5 million, which caused the lag |
| 106 | Technical: the speed limit in the test stayed at 16.7 ms although the wave 15 boss sits right on it | None on record | A looser test would hide a real slowdown |
| 107 | Technical: shipped with about 8% slower drawing of that boss on devices without a graphics chip | Drop the dark line on puddles | Phones have a graphics chip; you were told before the ship |
| 108 | Logic: a new librarian counts as shown only when you tap a button | None | Closing the game there doesn't lose the news |
| 109 | Technical: which chapter freed a librarian is saved for good | Keep it only while playing | That was lost on a resumed shift |
| 110 | Logic: first-time messages the book pages replace are gone; those about survive rooms, gold hearts, Inkmaw and editions stay | None | The pages don't explain those |
| 111 | Logic: the lost chapters of The Sunken Stacks never show the water pages | None | They have no rising water |
| 112 | Logic: "Show tips again" brings the book pages back, "Reset progress" doesn't. A bit odd: a full reset repeats the story but not the pages | None | Tips already worked that way |
| 113 | Technical: the 14 page pictures sit in the game file: 254 KB, about 18% bigger | None on record | The game stays one file that works offline |
| 114 | Logic: a "full" room is 10 effects' worth; enemies and their shots count too, so your effects also calm down in a crowd you haven't hit yet | None on record | Not given |
| 115 | Feel: effects last 60 to 100% of their old time, and up to 30% less again in a full room | None on record | You asked for less noise |
| 116 | Look: bosses still flash fully white when hit; only smaller enemies get the tint | None on record | Not given |
| 117 | Look: coffee cups are bigger too, 20 px, one step smaller than hearts | None on record | Hearts come first |
| 118 | Look: hearts and cups never blink out fully in their last 3 s | The old blink, which hid them completely | You can still find them |
| 119 | Logic: the bigger heart appears at half health, not at a fixed number of hearts | None on record | It fits every librarian |

## 2.0.0 (live)
| # | Chosen | Other options | Why |
|---|---|---|---|
| 120 | Everywhere the same words: enemies, fines, streak for kills in a row, combo for a pair of perks | The mixed words it had before | Two names for one thing confuse |
| 121 | The Harbourmaster's glow is lantern gold and his health bar blue | The red glow enemies normally have | Red turned his blue boat purple |
| 122 | 27 props, one for each smaller boss, such as a pillow for the alarm clock | One draft per boss; you could change any | You can tell them apart by their outline |
| 123 | Technical: never go back to 1.31, only fix forward | None on record | 1.31 would drop the new books' progress on its first save |
| 124 | Logic: no trapped librarian in a special room | None on record | Two goals at once |

## 2.2 library and looks (built, not live)
| # | Chosen | Other options | Why |
|---|---|---|---|
| 125 | The Comic book cover is violet | Pink | Pink is an enemy colour |
| 126 | Ruined rooms hint at what they become: a sheet over the counter, a torn map, crooked frames | None written down | You see what you're saving for |
| 127 | The new grey cat has no glasses | Glasses, as the old cat had | Its eyes are what makes it cute |
| 128 | A thrown cover shows one bold mark | The full cover from the picture you saw | A thrown book is about 9 px long on a phone |
| 129 | Thrown covers get a pale edge and a thin dark line | Only the pale edge (tried) | Pale covers faded in The Unwritten |
| 130 | Comic's burst is yellow | A white middle | White looked like an enemy page |
| 131 | The small courier in the chapter pictures stays teal whatever you wear | None on record | Not given |
| 132 | A bought cover doesn't show where a perk has its own book, and the Archivist's traps stay blue | None on record | Not given |
| 133 | No message when a room is restored; the light and sound are the moment | A message (tried) | It covered the room you had just changed |
| 134 | The dust sheet is drawn flat | With a bright highlight (first version) | It looked like an object on top |
| 135 | Logic: snacks one at a time, changeable any time: +1 Reroll, +1 Banish or +10% fines (this multiplies with Fine Collector) | None | No extra power in a fight |
| 136 | Logic: a second tap within 0.8 s of a restore buys nothing | None | No double spending |
| 137 | Logic: the Map Room shows the real next offers: one door, then both, then the room after | None | It's never wrong |
| 138 | Technical: purchases go in one new save field; going back to a version before 2.2 would lose them. Hard to undo | None | Old saves stay as they are |
| 139 | Technical: "1.2 to 1.9 good shifts per step, about 14 in all" is worked out from the reward rules, not measured | None | The test player can't clear books 3 to 7 |
| 140 | Logic: buying a look puts it on at once | None on record | Not given |
| 141 | Logic: one tap on Buy pays, without "are you sure?" and without refunds | None on record | The button shows the price, and a second tap can't pay twice |
| 142 | Logic: one outfit and one cover at a time, chosen separately | None on record | Not given |
| 143 | Logic: a look you only tried on is forgotten when you leave | None on record | What you wear is what you see |
| 144 | Technical: nothing extra is saved until your first purchase; an unknown look falls back to the free one | None on record | Old saves stay as they are |
