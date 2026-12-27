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
| 1 | The twist: the first book was signed O. VERDUE and everyone read it as the late stamp | An ordinary real name on the cover (my first version); he stamps the books OVERDUE himself so they look borrowed | It explains the game's title and why nobody borrowed the books |
| 2 | His story is a letter: one line on a library card per finished book | A full page after each book (my first pitch) | Nobody wants a wall of text after a boss |
| 3 | The seven final bosses are voices in his head; the smaller bosses are his made-up names | All bosses are made-up names | The first book carries his real name, so its boss can't be a made-up one |
| 4 | Only the seven final chapters and the very first chapter get new lines | Rewrite the lines of all 43 chapters | The other jokes work and don't fight the story |
| 5 | When you lose: vague lines first, "Draft 14" only once you reach the last book | The draft number from the start | The number would give the twist away |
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
| 41 | Logic: finished books from before 2.1.0 get their cards silently | A card screen for each one, in a row | A queue of screens annoyed in New librarian! too |
| 42 | Logic: tester mode shows no card at a chapter's end | None on record | Nothing is saved in tester mode |
| 43 | Logic: "Draft 14" counts on from the shifts already on the phone (at most 50) | None on record | Old players don't start at 1 |
| 44 | Logic: "Show tips again" doesn't repeat the story; "Reset progress" does | None on record | A story isn't a tip |
| 45 | Technical: what you've seen is kept in the existing tips save | None on record | No new save that could break |
| 46 | Order: the story ships before the library and looks | None on record | You asked for the story after those were built, and it was the bigger gap |

## 2.0.1 (live)
| # | Chosen | Other options | Why |
|---|---|---|---|
| 47 | Who gets the eye in a fight: danger, you, hearts, enemies, your books, effects last; your hits at about 60%, screen shake 14 to 8 | None written down; you saw a before and after picture | Your note: "I can't tell my attacks from enemy anymore" |
| 48 | Enemy shots get a pale edge, danger areas are fainter in books 5 to 7, at most 2 red lanes at a time | None written down | Two critics found those books too red |
| 49 | Final bosses get their own entrance: 2 s the first time, 0.9 s later, a tap skips it | Cut the Ghostwriter's 3 s page to 2 s as well (kept at 3) | His page needs time to be read |
| 50 | Boss names lie on the floor beside you | The old black strip over the boss's face | The strip hid what you were meant to look at |
| 51 | New librarian! shows a big portrait from the front, with the move in a small window | Figures from above (the first version, sent back) | From above you mostly saw a hat |
| 52 | At most one New librarian! per chapter | All in a row; only the newest | Four in a row after a loss felt wrong |
| 53 | Nothing hurts for 1 s after a boss's entrance | Change only the vine trap that caused it | Other chapters had the same early hits |
| 54 | The water bar and the books' signs fade over a boss | Move them aside in boss rooms | The noise bar already works this way |
| 55 | The picture's sharpness has a cap, never under 1.5x; it goes lower only when a device is slow | A lower cap for everyone | That made iPads blurry |
| 56 | Puddles are drawn clearly, also over the dark | Leave out the line over the dark (a little faster) | You asked to see what slows you down |
| 57 | Weak perks hit harder in the story; no perk got weaker | A boost against bosses only (tried first) | Those builds already died before the boss |
| 58 | Chapter 1, room 3 has one tougher enemy; a failed "Don't wake it" sends its enemies over 35 s | All at once, as before (Don't wake it) | An early scare, and a loss you can survive |
| 59 | Quit to title keeps your shift and takes one tap | Lose the shift, with a second tap to confirm (as before) | Closing the app already kept it |
| 60 | Ripples at your feet show you're slow, no word SLOW | The word SLOW, as in the drawing you saw | The screen was already too noisy, and the page explains it |
| 61 | "SHHH! lowers it" hides while SHHH! isn't charged | Show it whenever the water is up | A tap would do nothing then |
| 62 | GROWING FAST, TURNING FAST and RUBBING OUT stay on until the noise is well down | None | With one limit they would flicker |
| 63 | "How it works" stands in the open book's top row | On the page itself, as drawn | No room there on small phones |
| 64 | Pause, small phones: "How it works" shares a row with Settings | A row of its own (built first) | Pause then had to scroll |
| 65 | Boss and special rooms leave the explanation for the next room | None | Nothing covers a big moment |
| 66 | The Horror's page says that SHHH! calls the Quiet One | None | It's the opposite of the other books |
| 67 | Cat: a tuft of fur flies off when hurt | Glasses flying off, as before | The glasses are gone |
| 68 | Helper cats are lighter with a pale edge | The same grey as The Cat | Plain grey vanished in dark rooms |
| 69 | Helper cats walk behind you | In front, as before | They covered your face |
| 70 | Stray Colony's second cat wears violet, the first teal | None | You can tell them apart |
| 71 | Cat: copper eyes, not the warmest copper | A warmer copper | Those colours belong to enemies |
| 72 | Known flaw: three perk hats at level 3 cover part of The Cat's eyes | A hat further back | A test limits how far back a hat may sit |
| 73 | Title: all three options were still and dark | Moving scenes with thrown books | You had turned busy ones down |
| 74 | Title: fewer rows, small buttons together | The old five rows | The picture needed the room |
| 75 | Dropped hearts are 27 px instead of 14, and 31 px when you're at half health or less | None on record | You asked for more prominent hearts |
| 76 | Each enemy shot has its own dark ring and is drawn on top | None on record | They used to lie under your sparks |
| 77 | Harmless red, pink and orange sparks became paper-coloured | None on record | Red belongs to danger |
| 78 | An enemy you hit gets a tint instead of turning white | None on record | Calmer |
| 79 | The "+1 coin" pop-ups went as well | Remove only the damage numbers, as you asked | Not given |
| 80 | Your effects fade further as a room fills up; your books stay at 72% or more | None on record | Danger stays readable in a crowd |
| 81 | New librarian!: the move plays in a small room scene, facing you | None | Readable at that size |
| 82 | NEW stays on a librarian you haven't played yet | None | Not given |
| 83 | Logic: a shift is saved at the start of each room, never inside one | None on record | A half-fought room can't be restored fairly; closing on the perk cards replays the room you had cleared |
| 84 | Logic: the boost for weak perks is only in the story | In Endless as well | Hall of Fame scores stay comparable |
| 85 | Logic: no perk level may lower your damage | Leave it, as the first version did | A card must never make you weaker |
| 86 | Logic: a librarian you're already playing is never announced as new | Announce everyone once | "New!" is wrong for someone you know |
| 87 | Logic: the Grandfather's first swing comes 1.3 s later | None on record | His speech card covered the warning |
| 88 | Logic: room words and the noise bar hide while the duel bell is up | None on record | They lay over the duel |
| 89 | Technical: the picture is capped at 1.6 million pixels and gets coarser only when frames stay slow | None on record | Your screen drew 2.5 million, which caused the lag |
| 90 | Technical: the speed limit in the test stayed at 16.7 ms although the wave 15 boss sits right on it | Raise the limit | A looser test would hide a real slowdown |
| 91 | Technical: shipped with about 8% slower drawing of that boss on devices without a graphics chip | Drop the dark line on puddles | Phones have a graphics chip; you were told before the ship |

## 2.0.0 (live)
| # | Chosen | Other options | Why |
|---|---|---|---|
| 92 | Everywhere the same words: enemies, fines, streak for kills in a row, combo for a pair of perks | Monsters or creatures; coins | Two names for one thing confuse |
| 93 | The Harbourmaster's glow is lantern gold and his health bar blue | The red glow enemies normally have | Red turned his blue boat purple |
| 94 | 27 props, one for each smaller boss, such as a pillow for the alarm clock | One draft per boss; you could change any | You can tell them apart by their outline |
| 95 | Technical: never go back to 1.31, only fix forward | Go back if something breaks | 1.31 would drop the new books' progress on its first save |
| 96 | Logic: no trapped librarian in a special room | None on record | Two goals at once |

## 2.2 library and looks (built, not live)
| # | Chosen | Other options | Why |
|---|---|---|---|
| 97 | The Comic book cover is violet | Pink | Pink is an enemy colour |
| 98 | Ruined rooms hint at what they become: a sheet over the counter, a torn map, crooked frames | None written down | You see what you're saving for |
| 99 | The new grey cat has no glasses | Glasses, as the old cat had | Its eyes are what makes it cute |
| 100 | A thrown cover shows one bold mark | The full cover from the picture you saw | A thrown book is about 9 px long on a phone |
| 101 | Thrown covers get a pale edge and a thin dark line | Only the pale edge (tried) | Pale covers faded in The Unwritten |
| 102 | Comic's burst is yellow | A white middle | White looked like an enemy page |
| 103 | The small courier in the chapter pictures stays teal whatever you wear | None on record | Not given |
| 104 | A bought cover doesn't show where a perk has its own book, and the Archivist's traps stay blue | None on record | Not given |
| 105 | No message when a room is restored; the light and sound are the moment | A message (tried) | It covered the room you had just changed |
| 106 | The dust sheet is drawn flat | With a bright highlight (first version) | It looked like an object on top |
