# Problem Solving Practice Timer

A browser-based practice timer for timed problem solving in Physics, Chemistry, Biology and Mathematics. Set a target time per question, record whether you solved it, and review your progress with charts and a small in-browser prediction model.

**Live site:** https://thanmayroobanathans.github.io/Problem-Solving-Practice-Timer/

## Getting started

Open `index.html` in a browser, or use the live site. There is no build step. The page loads its libraries from public CDNs, so it needs an internet connection. Pushes to `main` are published to GitHub Pages by `.github/workflows/jekyll-gh-pages.yml`.

## How to use

1. Enter your name and select **Start Session**.
2. Choose a subject and enter a target time per question, in seconds.
3. Select **Start Timer**. When the countdown ends you are asked whether you solved the problem; **Stop Timer** ends early and records the attempt as unsolved.
4. Select **Run Advanced Analytics** to see your results.

## Features

- **Progress counters** for solved and unsolved questions today, this week and this year, plus solved counts per subject.
- **Analytics:** total attempts, solved/unsolved split, and average time for solved and unsolved questions, with a per-subject bar chart ([Chart.js](https://www.chartjs.org/)).
- **Solve-probability prediction:** a small neural network ([TensorFlow.js](https://www.tensorflow.org/js)) is trained in the browser on your own attempts (time spent plus subject) and estimates the probability of solving a question in a given subject and time.
- **Local storage:** every attempt is saved in the browser's `localStorage`; nothing is sent to a server.

## Project structure

| File | Purpose |
|---|---|
| `index.html` | The complete app: markup, styles and scripts |
| `google7fd7b47947fe7beb.html` | Google Search Console site-verification file |

## Known issues

- **Google sign-in does not work.** The second `<script>` block declares `let questionRecords` again, which the browser rejects as a duplicate declaration, so `handleGoogleLogin` is never defined. It also refers to an `#authContainer` element that does not exist on the page. The name-based session works normally.
- The today/week/year counters start from zero on each page load; only the analytics view reads the saved history.
