# Balance simulation: first results

Dec 15, 2026 · @Dave

300 simulated lives from birth to 50, played on the year card and scenes only (no Rest, Work or Train). Run it again any time with `pnpm balance`. Nothing has been tuned yet: the fixes below wait for Dave's approval.

## A typical life

Growth looks healthy until about 20. After that, the main path maxes out by 30 and gold barely moves. Each cell shows low / typical / high (10th, 50th and 90th percentile).

| Age | Sum of 10 attributes | Highest attribute | Top path rank (max 10) | Gold | Health |
| --- | --- | --- | --- | --- | --- |
| 10 | 71 / 77 / 86 | 13 / 18 / 26 | 1.8 / 2.9 / 3.6 | 10 / 13 / 20 | 76 / 80 / 80 |
| 16 | 88 / 101 / 121 | 20 / 32 / 51 | 3.1 / 4.6 / 5.5 | 10 / 20 / 32 | 64 / 80 / 80 |
| 20 | 103 / 126 / 155 | 26 / 45 / 72 | 3.4 / 5.4 / 8.0 | 10 / 20 / 33 | 54 / 70 / 80 |
| 30 | 161 / 238 / 321 | 55 / 111 / 189 | 5.2 / 10 / 10 | 10 / 20 / 33 | 38 / 60 / 76 |
| 40 | 256 / 439 / 686 | 119 / 229 / 468 | 7.8 / 10 / 10 | 10 / 19 / 33 | 26 / 50 / 70 |
| 50 | 432 / 857 / 1,506 | 245 / 485 / 1,050 | 10 / 10 / 10 | 10 / 19 / 36 | 15 / 40 / 62 |

Health falls because the simulation never rests or heals, so that column is not a problem in itself. 25 of 300 died before 50.

## Scene outcomes

Scenes are too easy: 72% of all scenes end in success or triumph, and disasters almost never happen. Shadow and contest scenes are the only ones with real risk. The total is 14,275 scenes.

| Template | Disaster | Failure | Mixed | Success | Triumph |
| --- | --- | --- | --- | --- | --- |
| All | 0% | 5% | 22% | 47% | 25% |
| Contest | 2% | 11% | 31% | 34% | 21% |
| Shadow | 2% | 19% | 37% | 34% | 9% |
| Study | 1% | 8% | 30% | 40% | 21% |
| Quiet | 1% | 6% | 15% | 43% | 35% |
| Service | 0% | 5% | 23% | 50% | 22% |
| Social | 0% | 3% | 22% | 41% | 34% |
| Work | 0% | 3% | 18% | 47% | 32% |
| Journey | 0% | 2% | 18% | 54% | 26% |
| Hunt | 0% | 2% | 19% | 52% | 27% |

## Problems and proposed fixes

Seven problems, in order of how much they hurt the game. Fixes 1, 3 and 4 only change numbers in the lore files. Fixes 2, 5, 6 and 7 also need small code changes.

| # | Problem | Proposed fix | Target |
| --- | --- | --- | --- |
| 1 | Faith wins half of all lives (51%), wanderer 25%, arcane 0%. Temples are in almost every settlement and the card keeps offering your top path. | Stronger freshness penalty for repeating the same path, and a lower weight from rank (0.1 to 0.05 per rank) | No path above 25% of lives |
| 2 | Scenes are too easy (72% success or better). Path rank adds its full value to every roll. | Path rank adds half its value to rolls, and targets rise +1 every 5 years of age instead of +2 every 10 | About 45% success or better, 25% mixed, 22% failure, 8% disaster |
| 3 | Paths max out (rank 10) by age 30 for a typical life, leaving 20+ flat years. | Fresh start doubling only below rank 2; success and triumph give 1.1 and 1.3 instead of 1.25 and 1.5 | Typical top rank 7 at 30; rank 10 only for focused lives after 40 |
| 4 | 67% of attribute gains hit the rule-sheet cap, so a higher path rank doesn't raise gains. | Raise cap growth from 10% to 20% of the attribute's value | Cap hit in about 30% of gains |
| 5 | 23.5 people met per life is far too many hooks for Milestone 2.5. | Meet someone 20% of the time (was 50%), and only on a mixed or better result | About 8 people per life |
| 6 | Gold stays near 20 all life. Scenes pay little, and Work (months) isn't simulated. | Add Work to the simulation before judging. If still flat, raise work and trade gold caps | Gold grows with social rank and trade path |
| 7 | Nobody chose the arena, so wounds and arena tiers were never tested by the simulation. | Add an arena-focused run to the simulation | Check wounds and tier progress |

## After the fixes

Dave approved fixes 1 to 4 and 6, and kept the meet rate (fix 5 dropped: people met are stored as dormant data, D39). The simulation now also Works twice and Rests once a year from age 10, half of all lives move to another place at 16, every background gets its approved head start, and there is an arena-focused run. 300 lives, typical values (50th percentile), before → after:

| Measure | Before | After | Target |
| --- | --- | --- | --- |
| Success or better | 72% | 49% | about 45% |
| Disaster / failure | 0% / 5% | 1% / 13% | 8% / 22% |
| Top path rank at 30 | 10 | 5.8 | about 7 |
| Top path rank at 40 | 10 | 9.7 | 10 only for focused lives |
| Gains that hit the cap | 67% | 31% | about 30% |
| Gold at 30 / 50 | 20 / 19 | 369 / 1,434 | grows with rank and trade |
| People met per life | 23.5 | 23.7 | kept (D39) |
| Strongest path | faith 51% | faith 58% | no path above 25% |

**Arena-focused run** (200 lives that live in a capital from 16 and enter the arena whenever it is on the card): 58 of 200 died before 50, median age 40. Arena wins per life 0 / 6 / 24. Lasting wounds stay rare (90th percentile: 1).

## Still open

- **Faith still wins most lives.** The cause is the content, not the numbers. Villages only have a tavern, temple, wilds and road, so a village life mostly sees temple and road options, and 5 of the 8 most picked options are temple ones (pilgrimage, tend the sick, serve at the temple, guard the temple). Rest years for big options and a stronger repeat penalty helped only a little. Tested: giving villages a smithy and market brings faith to 41%. The real fix is content for Dave to decide: more village spots and more village options for craft, trade, warrior and wilds.
- **Scenes are still a little easy:** 14% failure or worse against a 30% target.
- **The arena is deadly for someone who fights every year** (3 in 10 dead by 50). That fits a dark fantasy, but Dave may want more Rest or a healer visit after a bad bout.
