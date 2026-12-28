/** #72 job post templates: a complete, consistent starting text the company edits. */
export const JOB_TEMPLATES: ReadonlyArray<{ id: string; label: string; text: string }> = [
  {
    id: "dev",
    label: "Developer job",
    text: `About the role:
We are hiring a [ROLE] to join our team in [CITY / Remote].

What you will do:
- Build and maintain [WEB / MOBILE] features
- Work with the team on code reviews and testing
- Fix bugs and improve performance

Skills needed:
- [SKILL 1], [SKILL 2], [SKILL 3]
- Git and teamwork

Nice to have:
- [EXTRA SKILL]

What we offer:
- Salary: [AMOUNT or Negotiable]
- [BENEFITS: training, flexible hours...]

How to apply: click Apply and share your CV and portfolio.`,
  },
  {
    id: "intern",
    label: "Internship",
    text: `Internship: [ROLE] ([DURATION] months, [PAID / stipend amount / unpaid])

Who can apply:
- Students or fresh graduates in [FIELD]
- Basic knowledge of [SKILLS]

What you will learn:
- Real projects with a mentor
- [TOOLS / PROCESS]

Certificate: yes, on completion.
Location: [CITY / Remote]. Hours: [TIMINGS].

We never ask for any fee to apply or to join.`,
  },
  {
    id: "freelance",
    label: "Freelance project",
    text: `Project: [SHORT TITLE]

What we need:
- [DELIVERABLE 1]
- [DELIVERABLE 2]

Budget: [AMOUNT]   Time: [DAYS / WEEKS]
Skills: [SKILLS]

Share links to similar work you have done when you apply.`,
  },
  {
    id: "scholarship",
    label: "Scholarship / competition",
    text: `[NAME OF SCHOLARSHIP / COMPETITION]

Who can apply: [ELIGIBILITY]
What you get: [PRIZE / FUNDING / BENEFITS]
Important dates: [DATES]
How to apply: [STEPS]

Official page: [LINK]`,
  },
];
