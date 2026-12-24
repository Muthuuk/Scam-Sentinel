# Scam-Sentinel

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25609554.svg)](https://doi.org/10.5281/zenodo.25609554)
Live app: https://scam-sentinel-eoun.onrender.com

**Is this message a scam? See the warning signs, why they matter, and what to do next.**

Scam-Sentinel is a free check for suspicious texts, emails and chat messages, written for families, small firms and charities in the UK. It teaches one habit: pause, then check through a contact you already trust.

> Research prototype for teaching and evaluation. It looks for known warning signs and never says a message is safe. It is not official advice and is not connected to any bank or the police.

## What it does

| Screen | What you get |
|---|---|
| 1. Check a message | A warning level, the reasons, the words that mattered and one next step |
| 2. Check a web address | Which website an address really belongs to, and whether it copies a well-known name |
| 3. I may have been scammed | A red button on every screen: who to contact first, in order |
| 4. Before you pay | Seven questions and a call-back checklist for small firms and charities |
| 5. Tricks explained | Trust, authority, urgency and secrecy |
| 6. Guard your web | Habits for people, and steps to protect an organisation's website and email |
| 7. Facts and figures | Charts of official UK fraud figures, open message data and the app's test results |
| 8. Ask a question | Checked answers to questions typed in plain English. Not a chatbot |
| 9. Give feedback | The shared evaluation form |
| 10. About and sources | Limits, test results and privacy |

There are three results: strong warning signs (red), check first (amber) and no known warning signs (grey). There is no green result. Four fixed rules can raise a result but never lower it:

1. A request for a password, PIN or security code is always red.
2. A request to install a remote-control program is always red.
3. A request to pay, buy gift cards or change bank details is never below amber.
4. A payment request that also asks for secrecy is always red.

## Privacy

Everything is checked in the browser. What you paste is not saved or sent. Links are read as text and never opened. The only thing that leaves the device is an anonymous count of visits and button presses.

## How well does it work?

It was measured on 80 invented UK messages (`data/uk_test_set.json`), half of them set aside until the rules were written.

| Test | Target | First result on the set-aside half |
|---|---|---|
| Scams given red or amber | at least 90% | 17 of 20 (85%), **not met** |
| Genuine messages wrongly given red | no more than 5% | 1 of 20 (5%), met |

The misses were then fixed and all 80 are now handled correctly, but that is not independent evidence. The messages were written by the same author as the rules, and a larger, independently written set is still needed.

### The trained model

A small word model was trained on the SMS Spam Collection (Almeida and Hidalgo, 2011; UCI Machine Learning Repository; CC BY 4.0; doi:10.24432/C5CC84). Only the word weights are stored here, not the messages.

| Tested on | Unwanted or scam messages flagged | Genuine messages wrongly flagged |
|---|---|---|
| Messages of the kind it learned from (kept aside) | 138 of 149 (93%) | 0 of 966 |
| The 80 invented UK messages | 15 of 40 (38%) | 10 of 40 (25%) |

The model cannot tell today's UK scams from genuine formal messages, so it is shown as a second opinion and **does not change the warning level**. The level comes from the hand-written patterns and fixed rules alone.

## Data sources for the charts

- UK Finance, *Annual Fraud Report 2026* (figures for 2021 to 2025).
- SMS Spam Collection, as above (counts only).

## Run it and test it

Open `index.html` in a browser. No installation is needed.

```
node tests/test_agents.js      # the agents and the fixed rules
python tests/test_browser.py   # every screen, in a real browser, at desktop and phone sizes
node tools/measure.js --list   # repeat the test-set figures
python tools/train_model.py sms.tsv   # retrain the model (download the collection from UCI first)
node tools/build_stats.js sms.tsv     # rebuild the numbers behind the charts
```

## Based on

Ramachandran, M. (2026) *Guide to AI for Cybersecurity*, Volumes 1 and 2. Springer. The shared screen code comes from [Trust-Sentinel](https://github.com/Muthuuk/Trust-Sentinel).

MIT licence.
