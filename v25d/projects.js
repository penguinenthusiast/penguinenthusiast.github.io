// The project list. Everything on the bridge and in the project places is made from this:
// one entry per project gives one lantern, one address (#/work/<key>) and one place.
// To add a project, add an entry. `place` names its scene; a project without a place of its own
// uses the shared lantern corridor.

const R = '../../'; // project root, relative to prototypes/v25d/

export const PLACES = {
  archive:    { name: 'The scroll archive',            inside: true },
  apothecary: { name: 'The apothecary steam room',     inside: true },
  roof:       { name: 'The rooftop bath under the stars', inside: false },
  shrine:     { name: 'The fox shrine in the cedars',  inside: false },
  corridor:   { name: 'The lantern corridor',          inside: true },
};

// Written for someone with no science background. Each project has:
//   line     one sentence for its lantern card
//   what     what the tool does, in plain words
//   finding  the short result used on the bridge and in the index
//   verdict  what testing showed, and verdictMore, what that means
//   metrics  [the number, what it counts, why it matters]
// Every figure is copied from the project's case study; only the wording is simplified.
export const PROJECTS = [
  { key: 'variant', title: 'Variant', field: 'Lung cancer research', color: '#f6bf4e', place: 'archive',
    line: 'Finds which published cancer research really applies to one patient\'s tumor.',
    finding: '94% correct with AI, 60% with rules alone',
    resource: R + 'variant/docs/plans/index.html', resourceLabel: 'Design plans',
    what: 'Variant matches a tumor mutation to published cancer evidence. Rules decide which studies apply. AI reads messy notes and writes the summary.',
    verdict: 'The AI version identified the right outcome in 85 of 90 held-out runs. Rules alone got 18 of 30 right.',
    verdictMore: 'The biggest gain came from reading typos and unusual formats. Both versions used the same rules to decide which evidence applied.',
    metrics: [
      ['0 of 366', 'times a study that didn\'t apply was shown as evidence', 'The most dangerous mistake would be presenting a study about the wrong change as if it fit the patient. Across 366 chances, that never happened.'],
      ['2,351 of 2,353', 'references matched the source exactly', 'Every claim points to the study it came from, so a person can check it. The 2 slips were caught by an automatic check.'],
      ['$0.0017', 'to run one case, in about 7 seconds', 'Less than a fifth of a cent per case. The whole project cost under a dollar in AI fees.'],
    ],
    href: R + 'variant/docs/case-study.html', repo: null },

  { key: 'ligand', title: 'Ligand', field: 'Drug discovery', color: '#5fc4b0', place: 'apothecary',
    line: 'Helps drug researchers pick which compounds are worth testing next.',
    finding: '3 ms for the fixed workflow, 10,944 ms for the agent',
    resource: R + 'ligand/docs/plans/index.html', resourceLabel: 'Design plans',
    what: 'Ligand compares a compound with measured examples. When the match is too weak, researchers see the closest examples without a potency estimate.',
    verdict: 'Both workflows agreed on which compounds to score. The fixed version ran in 3 ms and the agent took 10,944 ms.',
    verdictMore: 'I kept the fixed workflow. The agent cost $0.0128 per run and added no improvement in the measured outcomes.',
    metrics: [
      ['82', 'compounds collected and checked by hand', 'From four chemical families. Every lab measurement (245 in all) was traced back to the original paper, because public databases sometimes copy numbers wrong.'],
      ['0.70', 'how similar a compound must be before it gets an estimate', 'On a 0 to 1 scale, where 1 means identical. The cutoff was set before testing, so it couldn\'t be adjusted afterwards to make the results look better.'],
      ['0 of 2,420', 'pairs from different families came close enough', 'Compounds from different families are never similar enough, so the tool only answers for families it knows. Given 13 compounds from a new family, it declined all 13 rather than guess.'],
    ],
    href: R + 'ligand/docs/case-study.html', repo: null },

  { key: 'cohort', title: 'Cohort Atlas', field: 'Breast cancer statistics', color: '#9ee6ff', place: 'roof',
    line: 'Tests whether gene expression improves a standard breast cancer survival score.',
    finding: 'A gain of 0.013, with uncertainty spanning zero',
    resource: R + 'cohort_atlas/docs/explorer/index.html', resourceLabel: 'Cohort explorer',
    what: 'I tested whether genetic data improved five-year survival predictions for 1,793 people with breast cancer. I set the endpoint and the test for success in advance.',
    verdict: 'Adding gene expression to the clinical score increased concordance by 0.013. The confidence interval included zero.',
    verdictMore: 'Concordance measures how often the model ranks two patients in the correct survival order. The 95% confidence interval for the gain ran from −0.002 to +0.027. This comparison applies to groups, not individual predictions.',
    metrics: [
      ['1,793', 'breast cancer patients studied', 'From METABRIC, a public research study, followed for a typical 9 to 10 years. Long follow-up matters: a five-year survival question needs patients tracked for at least five years.'],
      ['19,850', 'genes in the genetic data', 'Giving the model every gene at once didn\'t help either. That version did worse than the standard score almost everywhere.'],
      ['0.119', 'a warning sign from a safety check', 'The genes seemed to predict deaths from unrelated causes, like heart disease, which they shouldn\'t. It turned out they were mostly reflecting the patient\'s age. Once age was accounted for, that signal disappeared.'],
    ],
    href: R + 'cohort_atlas/docs/case-study.html', repo: null },

  { key: 'folio', title: 'Folio', field: 'Medical research search', color: '#f08a6c', place: 'shrine',
    line: 'Checks whether a paper supports a claim about a specific mutation.',
    finding: '0 unsupported claims across 55 statements',
    resource: R + 'folio/docs/reading-room/index.html', resourceLabel: 'Reading room',
    what: 'Folio searches a fixed collection of medical abstracts. If the papers mention only the gene, it labels that evidence and leaves the question about the exact mutation open.',
    verdict: 'Folio declined to make a variant-specific claim on 4 of 11 held-out questions that named a variant.',
    verdictMore: 'Even then it still shows what the research says about the gene, clearly labelled. Across 55 statements, none claimed more than its sources supported. The reading room lets you inspect the passages behind each decision.',
    metrics: [
      ['14,097', 'research summaries it searches', 'Taken from a public test collection where expert judges had already marked which papers are useful for each question, so the results are graded by people with no stake in this project.'],
      ['93.2%', 'of useful papers mention the gene', 'Finding papers about a gene, like EGFR, is easy: almost all the useful ones name it.'],
      ['19.0%', 'mention the patient\'s exact change', 'In a typical case, fewer than one useful paper in five names the exact change, like D770N. That gap is why Folio must check before it claims anything.'],
    ],
    href: R + 'folio/docs/case-study.html', repo: null },
];

export const placeOf = (p) => PLACES[p.place] ? p.place : 'corridor';
