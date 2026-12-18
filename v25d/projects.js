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
  bath:       { name: 'The resting hall off the baths', inside: true },
  corridor:   { name: 'The lantern corridor',          inside: true },
};

// Written for someone with no science background. Each project has:
//   line     one sentence for its lantern card
//   what     what the tool does, in plain words
//   helps    who it is for and how it helps them
//   verdict  what testing showed, and verdictMore, what that means
//   metrics  [the number, what it counts, why it matters]
// Every figure is copied from the project's case study; only the wording is simplified.
export const PROJECTS = [
  { key: 'variant', title: 'Variant', field: 'Lung cancer research', color: '#f6bf4e', place: 'archive',
    line: 'Finds which published cancer research really applies to one patient\'s tumor.',
    what: 'Lung cancers are often driven by a change (a mutation) in one gene. A researcher types in the change their patient has, and Variant searches a public library of cancer studies. It sorts the studies into three piles: about this exact change, about something close, and not about this patient at all, and it says why.',
    helps: 'Searching for a gene brings up every study about that gene, and many are about a slightly different change or a different cancer. Variant does that sorting in seconds, so a researcher doesn\'t mistake a near miss for a match. Fixed rules decide what applies; AI is only used to read messy typing and write the summary.',
    verdict: 'On 30 test cases it had never seen, the AI version gave the right outcome 94% of the time, against 60% for the rules alone.',
    verdictMore: 'The difference is mostly reading: real notes are full of typos and odd formats, and the AI could understand them where fixed rules gave up. It summarizes research for a person to review; it never recommends a treatment.',
    metrics: [
      ['0 of 366', 'times a study that didn\'t apply was shown as evidence', 'The most dangerous mistake would be presenting a study about the wrong change as if it fit the patient. Across 366 chances, that never happened.'],
      ['2,351 of 2,353', 'references matched the source exactly', 'Every claim points to the study it came from, so a person can check it. The 2 slips were caught by an automatic check.'],
      ['$0.0017', 'to run one case, in about 7 seconds', 'Less than a fifth of a cent per case. The whole project cost under a dollar in AI fees.'],
    ],
    resource: null, resourceLabel: null,
    href: R + 'variant/docs/case-study.html', repo: 'https://github.com/penguinenthusiast/variant' },

  { key: 'ligand', title: 'Ligand', field: 'Drug discovery', color: '#5fc4b0', place: 'apothecary',
    line: 'Helps drug researchers pick which compounds are worth testing next.',
    what: 'Drug researchers test many chemical compounds to find one that blocks EGFR, a protein that drives some lung cancers. Each lab test costs time and money. Ligand gives an estimate of how well a compound might work, but only when it closely resembles compounds that have already been measured. Otherwise it shows the closest measured compounds and gives no number.',
    helps: 'A wrong prediction can waste a whole round of lab work. Ligand is built to say "I don\'t have enough data on this kind of compound" instead of guessing, so researchers know exactly how much to trust each answer.',
    verdict: 'I also tested an AI assistant to run the tool. It made no mistakes, but a simple fixed program gave the same answers about 3,000 times faster and for free.',
    verdictMore: 'So the finished tool doesn\'t use AI. I decided before testing that this was an acceptable result: the point was to find out whether AI helps here, not to show it off.',
    metrics: [
      ['82', 'compounds collected and checked by hand', 'From four chemical families. Every lab measurement (245 in all) was traced back to the original paper, because public databases sometimes copy numbers wrong.'],
      ['0.70', 'how similar a compound must be before it gets an estimate', 'On a 0 to 1 scale, where 1 means identical. The cutoff was set before testing, so it couldn\'t be adjusted afterwards to make the results look better.'],
      ['0 of 2,420', 'pairs from different families came close enough', 'Compounds from different families are never similar enough, so the tool only answers for families it knows. Given 13 compounds from a new family, it declined all 13 rather than guess.'],
    ],
    resource: null, resourceLabel: null,
    href: R + 'ligand/docs/case-study.html', repo: 'https://github.com/penguinenthusiast/ligand' },

  { key: 'cohort', title: 'Cohort Atlas', field: 'Breast cancer statistics', color: '#9ee6ff', place: 'roof',
    line: 'Tests whether an expensive genetic test predicts breast cancer survival better than a standard score.',
    what: 'Doctors already estimate a breast cancer patient\'s outlook with a simple score built from the tumor\'s size, how abnormal its cells look, and whether it has spread to the lymph nodes. A genetic test of the tumor costs money, tissue and time. Cohort Atlas measures whether adding that genetic information predicts five-year survival any better.',
    helps: 'It helps decide whether an extra test is worth its cost, using records from 1,793 real patients. Every rule for judging the result was written down before any model was built, so a disappointing answer couldn\'t be quietly swapped for a better-looking one.',
    verdict: 'Adding the genetic data barely helped: prediction accuracy rose from 0.699 to 0.712, an increase too small to tell apart from no improvement.',
    verdictMore: 'Accuracy here means how often the model correctly picks which of two patients will live longer: 0.5 is a coin flip and 1.0 is always right. The margin of error on the 0.013 gain includes zero, so we can\'t be confident the gain is real. This compares groups of patients; it isn\'t a tool for any individual patient.',
    metrics: [
      ['1,793', 'breast cancer patients studied', 'From METABRIC, a public research study, followed for a typical 9 to 10 years. Long follow-up matters: a five-year survival question needs patients tracked for at least five years.'],
      ['19,850', 'genes in the genetic data', 'Giving the model every gene at once didn\'t help either. That version did worse than the standard score almost everywhere.'],
      ['0.119', 'a warning sign from a safety check', 'The genes seemed to predict deaths from unrelated causes, like heart disease, which they shouldn\'t. It turned out they were mostly reflecting the patient\'s age. Once age was accounted for, that signal disappeared.'],
    ],
    resource: R + 'cohort_atlas/docs/explorer/index.html', resourceLabel: 'Cohort explorer',
    href: R + 'cohort_atlas/docs/case-study.html', repo: 'https://github.com/penguinenthusiast/cohort_atlas' },

  { key: 'folio', title: 'Folio', field: 'Medical research search', color: '#f08a6c', place: 'shrine',
    line: 'Searches medical research and admits when it can\'t find a real answer.',
    what: 'Folio takes a patient\'s cancer type and the exact gene change found in their tumor, searches 14,097 summaries of medical research papers, and writes a short answer with its sources. Its most important job is noticing when the papers are only about the gene in general, not the patient\'s exact change, and saying so plainly.',
    helps: 'Doctors reviewing a case can spend an afternoon reading papers that mention the right gene but never the change their patient has. An AI summary would happily write a confident paragraph anyway, citing real papers that don\'t actually back it up. Folio is built never to do that.',
    verdict: 'On cases it had never seen, it declined 4 of the 11 that asked about a specific gene change (about one in four), because none of the papers it found mentioned that change.',
    verdictMore: 'Even then it still shows what the research says about the gene, clearly labelled. Across 55 statements, none claimed more than its sources supported. It summarizes research for a person to read and doesn\'t recommend treatment.',
    metrics: [
      ['14,097', 'research summaries it searches', 'Taken from a public test collection where expert judges had already marked which papers are useful for each question, so the results are graded by people with no stake in this project.'],
      ['93.2%', 'of useful papers mention the gene', 'Finding papers about a gene, like EGFR, is easy: almost all the useful ones name it.'],
      ['19.0%', 'mention the patient\'s exact change', 'In a typical case, fewer than one useful paper in five names the exact change, like D770N. That gap is why Folio must check before it claims anything.'],
    ],
    resource: R + 'folio/docs/reading-room/index.html', resourceLabel: 'Reading room',
    href: R + 'folio/docs/case-study.html', repo: 'https://github.com/penguinenthusiast/folio' },

  { key: 'bedline', title: 'Bedline', field: 'Intensive care operations', color: '#a99ae8', place: 'bath',
    line: 'Measures what predicting a patient\'s stay is really worth to a hospital\'s bed plan.',
    what: 'Bedline reads the first 24 hours of an intensive-care record and predicts how long that patient will stay. Then it does the part that usually gets skipped: it runs a year of simulated admissions to find out how many beds that prediction would actually save.',
    helps: 'Hospitals are sold stay-length models as a way to plan beds. Bedline measures what one is really worth instead of assuming. The prediction turns out honest and small, and the bed saving people expect from it mostly isn\'t there, because a plan built on single numbers ignores how wrong each number can be.',
    verdict: 'Planning from the model\'s predictions says a ward needs 13.81 beds. The same patients really fill 19.88.',
    verdictMore: 'The model itself is fine: about two hours better than guessing the usual stay. But six beds went missing between the prediction and the plan, and they were never in the prediction at all. They were in the spread around it.',
    metrics: [
      ['2 hours', 'better than guessing the usual stay', 'Across 1,595 intensive-care stays the model lands about two hours closer than simply guessing the typical stay (0.0823 days, a 4.3% improvement). That is a real gain, and a small one. It held in all 5 folds.'],
      ['6 beds', 'the gap a single prediction hides', 'Feeding one predicted number per patient into a bed plan says 13.81 beds. Feeding in the stays those patients really had says 19.88. The six beds between them were never in the prediction.'],
      ['14x', 'how much the spread outweighs the model', 'Dropping the uncertainty moves the bed count by 6.55. Swapping the whole model for a simple average moves it by 0.46. For a bed plan, getting the spread right matters about fourteen times more than getting the model right.'],
    ],
    resource: R + 'bedline/docs/plans/plan-04-simulate-capacity.html', resourceLabel: 'The simulation plan',
    href: R + 'bedline/docs/case-study.html', repo: 'https://github.com/penguinenthusiast/bedline' },
];

export const placeOf = (p) => PLACES[p.place] ? p.place : 'corridor';
