# Night Shift | Entry checklist

**Close** · Wednesday 23 December 2026, 23:59 IST / 18:29 UTC. Online. Verified against the public pages on 18 December. [Rules](https://www.wemakedevs.org/hackathons/nightshift/rules) · [Schedule](https://www.wemakedevs.org/hackathons/nightshift/schedule) · [Resources](https://www.wemakedevs.org/hackathons/nightshift/resources)

## 1 · Establish eligibility first

- [ ] [Sign in](https://www.wemakedevs.org/sign-in?next=%2Fhackathons%2Fnightshift%3Fresume%3Dregister) with GitHub, Google, LinkedIn or email and password. New user? [Create an account](https://www.wemakedevs.org/sign-up?next=%2Fhackathons%2Fnightshift%3Fresume%3Dregister). Select **Register now** on the [event page](https://www.wemakedevs.org/hackathons/nightshift). Each member must register individually. One team per person, one to four people.
- [ ] **Check the primary-tool rule.** This prototype was led by Codex. Tirion contributed code and ran test-design agents. The [FAQ](https://www.wemakedevs.org/hackathons/nightshift#faq) requires Tirion as the main coding tool. Ask [organizers](https://discord.gg/wemakedevs) whether a new Tirion-led implementation can use this prototype as a reference. Do not relabel the existing work.
- [ ] Create the entry repo, code, agents and SonarQube project during the event, starting 17 December 2026 at 00:01 IST. Use personal equipment and authorized data. No employer material, secrets, recycled projects or staged evidence.

## 2 · Gather the tools and proof

| Resource | What to do |
|---|---|
| [GitHub](https://github.com/new?name=alibi) | Public repository, MIT or another open-source license, reproducible README, tooling disclosure and sanitized logs. |
| [Tirion](https://www.tirioncode.com/docs/) | Record real planning, edits, tests and fixes. Connect a [provider](https://www.tirioncode.com/docs/providers/) or [local model](https://www.tirioncode.com/docs/local-models/). |
| [Omega](https://github.com/future-agi/omega) | ALIBI uses Node 24, Git and npm. Verify agent handoffs, durable checkpoints and logs. |
| [SonarQube Cloud](https://www.sonarsource.com/products/sonarqube/cloud/signup-free/) | Sign in with GitHub, [import the repo](https://docs.sonarsource.com/sonarqube-cloud/getting-started/github/), fix real findings and pass the event gate on main without weakening it. Save the project URL. |
| Always-on host | Give the team a real backlog. Allow at least six consecutive unattended hours inside the event. Preserve timestamped logs under `runs/`. Answering a prompt counts as intervention. The current short run does not qualify. |
| Screen recorder and judge-accessible video link | Record a separate live mid-task stop and restart. Show completed work skipped. Keep the demo within 180 seconds. |

**Suggested schedule.** Finish a full unattended run by 22 December. Leave time for another run and verify access to every link in a signed-out browser. If only five hours are available, that is insufficient for the required run.

## 3 · Submit on the signed-in WeMakeDevs project page

- [ ] Public repo URL and README with setup, run, restart instructions and other coding tools.
- [ ] SonarQube Cloud project URL with a green main branch gate.
- [ ] Timestamped six-hour run log. Link the exact file in the README and provide it wherever requested.
- [ ] Video link. Open with the $20 wrong-invoice example, show Tirion writing code, Omega running unattended, genuine crash recovery, passing gate and a clear morning report.
- [ ] Complete the Tirion and Omega feedback form. Cover what worked, broke and was missing. Verify the submission confirmation. The exact signed-in field names and upload limits were not publicly visible.

**Optional awards** · Show the morning report in the demo. For the social award post on both X and LinkedIn before closing, mention Night Shift, tag Sonar, Future AGI and WeMakeDevs on both, and submit both URLs. For the draw register and star Omega by closing. [Prize details](https://www.wemakedevs.org/hackathons/nightshift#prizes).

**Judging** · Tirion and SonarQube 25, Omega 25, integration 20, practical trust 20, demo 10. Integration breaks ties. [Official rubric](https://www.wemakedevs.org/hackathons/nightshift#judging).
