<a href="https://novalenti-workbench.onrender.com/"><picture><source media="(prefers-color-scheme: dark)" srcset="workbench/img/banner-dark.svg"><img src="workbench/img/banner-light.svg" alt="Valentino Herrera. I find what doesn’t add up, then build the tool that fixes it." width="100%"></picture></a>

I work across software, data and automation. My background is in banking operations and remote research, where one wrong record has a person on the other end of it. I build tools that catch those mistakes, explain them, and fix them.

**[Open the Workbench](https://novalenti-workbench.onrender.com/)** to use all eight applications in your browser. Nothing to install, and nothing you open is uploaded.

**Hiring?** Open my [interactive résumé](https://novalenti-workbench.onrender.com/#resume), paste in your job posting and see what matches. Or [download the PDF](workbench/valentino-herrera-resume.pdf) ([español](workbench/valentino-herrera-curriculum.pdf)).

**Have a project?** [Email me](mailto:valentinoherreraofficial@gmail.com?subject=A%20role%20or%20project%20for%20you). I work remotely on Eastern Time, in English and Spanish.

## Start with one of these

<table>
<tr>
<td width="50%" valign="top"><a href="https://novalenti-workbench.onrender.com/#audit"><img src="workbench/img/audit.png" alt="Record Audit Kit showing a customer list with problems circled in red"></a><br><b><a href="https://novalenti-workbench.onrender.com/#audit">Record Audit Kit</a></b><br>Clean a messy customer list. Safe fixes happen together, and anything with two possible answers waits for you. <a href="https://github.com/NOVALENTI/record-audit-kit">Python tool</a></td>
<td width="50%" valign="top"><a href="https://novalenti-workbench.onrender.com/#analytics"><img src="workbench/img/analytics.png" alt="Operations Analytics naming the team and channel behind a slowdown"></a><br><b><a href="https://novalenti-workbench.onrender.com/#analytics">Operations Analytics</a></b><br>Requests got slower. Find the team, the channel and the week it began, then download the report. <a href="portfolio/support-operations">SQL and Python</a></td>
</tr>
<tr>
<td valign="top"><a href="https://novalenti-workbench.onrender.com/#airea"><img src="workbench/img/airea.png" alt="AIREA in its Obsidian finish, playing a chord progression"></a><br><b><a href="https://novalenti-workbench.onrender.com/#airea">AIREA</a></b><br>A virtual instrument by NOVALEN†I. Pick a progression, shape it, play over it and export WAV or MIDI. The commercial plug-in is private and in development. I’ve been producing music for almost a decade.</td>
<td valign="top"><a href="https://novalenti-workbench.onrender.com/#sequencer"><img src="workbench/img/sequencer.png" alt="FM-1 Polyseq step grid"></a><br><b><a href="https://novalenti-workbench.onrender.com/#sequencer">FM-1 Polyseq</a></b><br>Eight instruments in one sequencer. Swap the whole machine mid-beat, then export your track. The companion firmware is written in C. <a href="https://github.com/NOVALENTI/fm1-polyseq">C99 source</a></td>
</tr>
<tr>
<td valign="top"><a href="https://novalenti-workbench.onrender.com/#qa"><img src="workbench/img/qa.png" alt="Website Check highlighting a problem on a bakery page"></a><br><b><a href="https://novalenti-workbench.onrender.com/#qa">Website Check</a></b><br>See what is broken on a web page and who it affects, then repair the HTML. <a href="https://github.com/NOVALENTI/qa-interactive-tool">Python and Playwright</a></td>
<td valign="top"><a href="https://novalenti-workbench.onrender.com/#aetheris"><img src="workbench/img/aetheris.png" alt="Aetheris stopping a lookalike address at the third check"></a><br><b><a href="https://novalenti-workbench.onrender.com/#aetheris">Aetheris</a></b><br>Follow a request through a guarded API, and try to get past it. <a href="https://github.com/NOVALENTI/aetheris-public">FastAPI service</a></td>
</tr>
<tr>
<td valign="top"><a href="https://novalenti-workbench.onrender.com/#vault"><img src="workbench/img/vault.png" alt="AstroVault drawing each file from its fingerprint"></a><br><b><a href="https://novalenti-workbench.onrender.com/#vault">AstroVault</a></b><br>Every file becomes a drawing. Change one character and it gets caught. <a href="https://github.com/NOVALENTI/astrovault">Python tool</a></td>
<td valign="top"><a href="https://novalenti-workbench.onrender.com/#world"><img src="workbench/img/world.png" alt="NOVALENTI WORLD session console with guests voting"></a><br><b><a href="https://novalenti-workbench.onrender.com/#world">NOVALENTI WORLD</a></b><br>Run the door, the floor and the vote for a live session. The 3D venue is a private prototype. <a href="https://github.com/NOVALENTI/novalenti-world-showcase">Project notes</a></td>
</tr>
</table>

## Where to find each skill

<picture><source media="(prefers-color-scheme: dark)" srcset="workbench/img/skills-dark.svg"><img src="workbench/img/skills-light.svg" alt="A map from six skills to the applications that show them" width="100%"></picture>

| | |
| --- | --- |
| **Data** | SQL, Python, Excel, Google Sheets, Power BI, Tableau |
| **Software** | JavaScript, TypeScript, React, Node.js, FastAPI, Playwright, Web Audio, C |
| **Automation** | REST APIs, Zapier, Make, n8n, GitHub Actions |
| **Operations** | Salesforce, Notion, Trello, Google Workspace, Outlook |

## Experience

**Data Entry, Research and Development Analyst**, RCMG, remote, 2022 to present<br>
I investigate discrepancies in database records, verify corrections and build internal tools for routine data processing.

**Customer Service Representative and Software Operations Specialist**, Santander Bank, 2021 to 2022<br>
I reviewed account and transaction histories, handled confidential financial information and explained resolutions in writing.

Earlier: logistics at UPS, and service at Newport Creamery.

I also keep [writing samples in English and Spanish](portfolio/customer-support) that show how I handle a customer’s problem from first reply to handoff.

## How the Workbench is built

```mermaid
flowchart LR
  A[Landing page] --> B[Router]
  B -->|loads on demand| C[Eight applications]
  C --> D[Data library<br>CSV, dates, statistics]
  C --> E[Audio library<br>scheduler, WAV, MIDI]
  C --> F[Your files<br>stay in the browser]
```

There is no framework and no build step. Each application has its own stylesheet and loads when it is opened. [Read the source and test notes](workbench).

[valentinoherreraofficial@gmail.com](mailto:valentinoherreraofficial@gmail.com) &nbsp; [Himalayas](https://himalayas.app/@valentinoherrera1)
