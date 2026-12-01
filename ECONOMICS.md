# Color Wars Cast: economics

<!--
Use your own numbers from Langfuse. Do not make up numbers.
Replace every ___ and every line in angle brackets < >.
Short sentences are fine. A TA grades it (ECONOMICS, 10 points).
Numbers below came from the Langfuse API (US region) for the two runs. Items still marked ___ or < > are for you to fill in.
-->

## 1. What one viewer costs

Where the numbers come from: Langfuse project `___` (US region), session (broadcast) ids `a869429a-d8b7-4514-a9f9-e56a9978b123` (run A) and `f0c497fd-3010-4102-8bfc-f36f839a95e2` (run B).
Game: `r01-s01` (red `Bot 4` vs blue `Bot 1`). Voice: `Fenrir` (run A), `Puck` (run B). Persona: `Dash`.

Run A (Fenrir):

| Number                                   | Value   | Where I found it                            |
| ---------------------------------------- | ------- | ------------------------------------------- |
| Lines in the broadcast                   | 20      | Langfuse: generations in the trace          |
| Cost per line (average)                  | $0.0098 | Langfuse: trace cost / lines ($0.1954 / 20) |
| Cost per game (one broadcast)            | $0.1954 | Langfuse: the trace's total cost            |
| Latency (update to first audio, average) | 1007 ms | Langfuse: the generations' latency          |
| Audio seconds per game                   | 155.7 s | Langfuse metadata `audioSeconds`, added up  |
| Cost per viewer-hour                     | $4.51   | Cost per game x (60 / 2.6 game minutes)     |

The game minutes (2.6) are the time from the first line to the end of the last line in run B (22:55:27 to 22:58:03), which I watched without pausing. Run A had a pause in the middle, so its own clock time is longer. I used 2.6 minutes for both.

Which part costs the most: text in, audio in, text out (thinking) or audio out?
Audio in costs the most: about $0.117 of the $0.195 (60%) in run A. The model hears its own past lines again, so input audio grows through the game. Audio out is next ($0.048), then text in ($0.021) and thinking ($0.010).

## 2. Two voices or two personas

I compared: Fenrir and Puck, with the same persona (Dash), on the same game (`r01-s01`).

|                               | Option A: Fenrir              | Option B: Puck                |
| ----------------------------- | ----------------------------- | ----------------------------- |
| Cost per game                 | $0.1954                       | $0.2011                       |
| Cost per line                 | $0.0098                       | $0.0101                       |
| Audio seconds per game        | 155.7                         | 148.2                         |
| Latency (average)             | 1007 ms                       | 1032 ms                       |
| Which sounded better, and why | Not judged by ear (see below) | Not judged by ear (see below) |

Which is cheaper? Which is better? Is the better one worth its cost?
Fenrir is cheaper by $0.0057 per game (about 3%) and answered 25 ms faster. I did not compare how they sound, so I pick on cost and speed: Fenrir. The gap is small, so if Puck sounds clearly better to a listener, it would still be worth the extra half a cent per game.

## 3. My price

Model (pick one): subscription.

|                                       | Value            |
| ------------------------------------- | ---------------- |
| Price                                 | $29.00 per month |
| Cost to serve that unit               | $18.04           |
| Gross margin = (price - cost) / price | 37.8%            |

How I worked out the cost of one unit:
A subscriber watches 4 hours a month (my assumption), so 4 x $4.51 per viewer-hour (Fenrir) = $18.04. Gross margin = ($29.00 - $18.04) / $29.00 = 37.8%. The price and the 4 hours are my assumptions, not measured. With Puck ($4.64 per hour) the cost would be $18.56 and the margin 36.0%.

Why a customer would pay this price:
A fan who wants a live, funny announcer for every game pays a flat monthly price and does not watch the meter. Free replays with captions only are the alternative, so the voice is what they pay for.

## 4. One residual risk

My cost per viewer-hour is stretched from one 2.6-minute game, and the cost does not grow in a straight line. Input audio is the biggest cost (60%) and it grows through a session, because the model hears its own past lines again. A subscriber who watches many games in one long session could cost much more per hour than $4.51 and wipe out the 37.8% margin. I would measure one session of 30 minutes or more before I set the price, and I would start a new session after every game so the input stops growing.
