"""Refresh the reading layer in each standalone case study without rewriting the study."""
from pathlib import Path
import re
import shutil

HERE = Path(__file__).resolve().parent
ART = HERE.parents[1] / "art"
ROOT = HERE.parents[2]
ROOMS = {
    "variant": dict(title="Variant", room="The scroll archive", subject="Lung cancer research",
        art="archive", guide="scroll-spirit", companion="wisp", other="tanuki", name="archivist",
        q="A study mentions the right gene. Does it cover the exact change in this patient’s tumor?",
        result="results", method="evaluation", limits="limits",
        heading="Reading the messy notes",
        takeaway="Both versions used the same rules to judge the evidence. AI helped read typos and shorthand, so more cases reached the right decision.",
        caption="Correct decisions on unseen cases",
        explain="Each scroll tracks the share of correct decisions. The AI version ran three times on each of 30 cases. The rules ran once per case. That gives 85 correct runs out of 90 and 18 out of 30, respectively.",
        terms=[("Mutation", "A change in a gene. A paper can name the right gene and still describe a different change."),
               ("NSCLC", "Non-small cell lung cancer, the group of lung cancers covered in this study."),
               ("Held-out case", "A case set aside until the tool was finished. It tests whether the tool handles something it has never seen."),
               ("Brief", "A short summary of the studies that apply, with citations a researcher can check.")],
        trail="Overview|The problem|The design|How it was tested|Results|Failure analysis|Testing version 3|Limits|Try it|Glossary"),
    "ligand": dict(title="Ligand", room="The apothecary", subject="Drug discovery",
        art="apothecary", guide="moth-spirit", companion="bucket", other="kappa", name="herbalist",
        q="When is a new compound similar enough to one we’ve measured to make a prediction we can trust?",
        result="agent", method="gate", limits="cannot",
        heading="The same decisions, much less time",
        takeaway="A fixed sequence of steps and an AI agent agreed on when to give an estimate. The fixed workflow was faster and had no AI fees, so it stayed.",
        caption="Time to complete a request",
        explain="A millisecond is one thousandth of a second. The fixed workflow finished in 3 milliseconds. The agent took just under 11 seconds. Both preserved every decision to withhold an estimate.",
        terms=[("Compound", "A substance researchers are studying. Ligand compares its structure with examples already measured."),
               ("Potency", "How much of a substance it takes to produce a defined effect in a particular test."),
               ("Gate", "The rule that decides whether the available examples are close enough to support an estimate."),
               ("Agent", "An AI system that chooses which tools to call. A fixed workflow follows the same sequence every time.")],
        trail="Overview|The decision|The data|The baselines|The gate|The agent|What it can do|Limits|The workbench|Where I was wrong|Next steps|Try it"),
    "cohort": dict(title="Cohort Atlas", room="The rooftop bath", subject="Breast cancer research",
        art="roof-cloudy", guide="cloud-spirit", companion="yuzu", other="bucket", name="cloud spirit",
        q="Does adding gene activity to a standard clinical score improve five-year survival predictions?",
        result="s5", method="s4", limits="s6",
        heading="A small rise, an uncertain gain",
        takeaway="The score rose from 0.699 to 0.712. The range of plausible changes includes zero, so these data can’t tell us whether adding gene activity really helped.",
        caption="Change in the ranking score",
        explain="The dot marks the measured gain. The line is its 95% confidence interval. It crosses the mark for no change, so both a slight loss and a small gain are compatible with the results.",
        terms=[("Cohort", "The group of people studied together. Each dot in the opening animation represents one person."),
               ("Gene expression", "A measure of how active genes are in a sample."),
               ("Concordance", "How often the score puts two people in the correct order for survival. A score of 0.5 is chance."),
               ("Interval", "A range that shows the uncertainty around an estimate. For a difference, zero means no change.")],
        trail="Overview|The decision|The data|The index|The baseline|The increment|Limits|Where I was wrong|Try it"),
    "folio": dict(title="Folio", room="The fox shrine", subject="Medical research search",
        art="shrine", guide="fox", companion="owl-spirit", other="umbrella-spirit", name="fox",
        q="When a paper mentions a gene but says nothing about the exact change, what can a search tool honestly claim?",
        result="heldout", method="gate", limits="cannot",
        heading="Knowing when to say less",
        takeaway="Eleven new questions named a specific genetic change. In four cases, Folio could show broader evidence about the gene but couldn’t support a claim about that exact change.",
        caption="One wish tablet per question",
        explain="The seven checked tablets represent questions with evidence for the exact change. On the four marked with a cross, Folio withheld that claim. A cross tells you what the retrieved passages could support, not what exists in all research.",
        terms=[("Variant", "A specific change in a gene. Here, a paper has to name that change to support a claim about it."),
               ("Abstract", "The short summary at the beginning of a research paper."),
               ("Retrieval", "Finding and ranking passages that might help answer the question."),
               ("Declined", "Folio did not have enough evidence for the specific claim. The reader can still inspect the broader sources.")],
        trail="Overview|The decision|The data|The baselines|The gate|The writer|Held-out results|What it can do|Limits|Where I was wrong|Next steps|Try it"),
    "bedline": dict(title="Bedline", room="The resting hall", subject="Critical-care operations",
        art="bath", guide="lantern", companion="paper-lantern", other="moth-spirit", name="lantern spirit",
        q="If we could predict how long each patient will stay, how many hospital beds would that actually save?",
        result="s5", method="s3", limits="s7",
        heading="Six beds hiding in the uncertainty",
        takeaway="Used the normal way \u2014 one predicted number per patient \u2014 the model says a ward needs 13.81 beds. The same patients really fill 19.88. The missing six were never in the prediction; they were in how wrong it can be.",
        caption="Beds filled over one simulated year",
        explain="Twenty-eight lanterns, one per bed; a lit lantern is a bed in use. Both rows take the same eight arrivals a day for a year. The only difference is whether each patient\u2019s stay is the single number the model predicted, or the stay that patient really had.",
        terms=[("Length of stay", "How long a patient stays in intensive care, from admission to discharge."),
               ("Point estimate", "A single predicted number, carrying no sense of how wrong it might be."),
               ("Occupancy", "How many beds are in use at once. It depends both on how long people stay and on how often they arrive."),
               ("Simulation", "Running a year of invented admissions many times over, to see the range of bed counts that could follow.")],
        trail="Overview|The decision|The data|The boundary|The model|What it is worth|Where it earns its place|Limits|Where I was wrong|Try it")
}
NOTES = {
    "variant": (
        "Think of the first cases as practice questions. The final 30 were written after the code was frozen, so they give a better sense of how it handles new notes.",
        "Start with the first row. The bars show how often each version made the right decision on new cases. The little black marks show its practice scores.",
        "There were 30 different cases. Running each one three times tests consistency, but it still covers only 30 situations."),
    "ligand": (
        "The gate checks whether a compound belongs to a familiar chemical family. Passing that check still leaves room for a prediction to be wrong.",
        "Read the refusals column first. Both approaches kept every refusal. Now compare latency, the time each took to respond.",
        "A blank estimate means the tool lacks enough familiar examples. The compound could still work."),
    "cohort": (
        "A baseline is the score to beat. Here the simpler comparison scored better at five years, so that’s the one to watch.",
        "Look for zero on the chart. The line reaches both sides of it, so the data leave room for either a small improvement or a small loss.",
        "These scores compare models across a group. They can’t predict what will happen to one person."),
    "folio": (
        "A gene is like a book title. A particular change is like a sentence in that book. Finding the title alone can’t tell you what the sentence says.",
        "Compare the two examples. Even a perfect list of relevant papers can leave the exact question unanswered.",
        "A citation tells you where a statement came from. You still need to check whether the statement describes that source accurately."),
    "bedline": (
        "A prediction and a plan are different things. Knowing roughly when each guest will leave is not the same as knowing how many beds to keep.",
        "Compare the two rows. Same patients, same arrivals; the only change is whether each stay is one number or a range.",
        "An average tells you where the middle is. It says nothing about how far the edges reach \u2014 and beds are filled by the edges.")
}

ICONS = dict(back='M21 12H3m7-7-7 7 7 7',right='M3 12h18m-7-7 7 7-7 7',down='M12 3v18m-7-7 7 7 7-7',
    moon='M20.8 14.3A9.2 9.2 0 0 1 9.7 3.2 9.2 9.2 0 1 0 20.8 14.3ZM17 2v7m-3.5-3.5h7',
    book='M12 6Q7 2 2 5v14q5-3 10 0 5-3 10 0V5q-5-3-10 1v13',
    close='M5 5l14 14M5 19 19 5',up='M12 21V3m-7 7 7-7 7 7',
    star='M12 1Q12 12 1 12Q12 12 12 23Q12 12 23 12Q12 12 12 1Z')
def icon(k):
    return f'<svg class="bh-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="{ICONS[k]}"/></svg>'

def graphic(key):
    if key == "variant":
        return ''.join(f'''<div class="bh-row"><span>{label}</span><i class="bh-roll" style="--portion:{pct}%"><i></i></i><b>{pct}%</b></div>''' for label,pct in [('With AI',94),('Rules alone',60)])
    if key == "ligand":
        return '<div class="bh-clocks">'+''.join(f'''<div><svg viewBox="0 0 72 77" aria-hidden="true"><path d="M29 3h14m-7 0v8M12 15l5 6M9 18l7-6"/><circle cx="36" cy="43" r="30"/><circle class="bh-ticks" cx="36" cy="43" r="25"/><path d="M36 43L{x} {y}"/><circle cx="36" cy="43" r="2"/></svg><div><span>{label}</span><b>{val} ms</b></div></div>''' for label,val,x,y in [('Fixed steps','3',36,23),('AI agent','10,944',54,35)])+'</div>'
    if key == 'cohort':
        return '''<div class="bh-interval"><span>−0.002</span><span>+0.027</span><i></i><b>+0.013</b></div><div class="bh-key">95% confidence interval &nbsp; · &nbsp; Dashed line at zero</div>'''
    if key == 'bedline':
        def beds(lit, total=28):
            out = []
            for i in range(total):
                frac = min(1.0, max(0.0, lit - i))
                if frac >= 1:   out.append('<i class="on"></i>')
                elif frac > 0:  out.append(f'<i class="half" style="--fill:{frac * 100:.0f}%"></i>')
                else:           out.append('<i></i>')
            return '<div class="bh-bedrow">' + ''.join(out) + '</div>'
        low, high, total = 13.81, 19.88, 28
        left, width = low / total * 100, (high - low) / total * 100
        return (beds(low) + f'<div class="bh-bedlabel"><span>Using the model\u2019s predictions</span><b>{low}</b></div>'
                + beds(high) + f'<div class="bh-bedlabel"><span>What really happens</span><b>{high}</b></div>'
                + f'<div class="bh-gapwrap"><i class="bh-gap" style="width:{width:.1f}%;margin-left:{left:.1f}%"></i>'
                  '<span>six beds the prediction never saw</span></div>')
    return '<div class="bh-ema">'+''.join(f'''<svg viewBox="0 0 36 49" aria-hidden="true" class="{'bh-no' if i>=7 else 'bh-yes'}"><path d="M18 13Q10 0 18 1Q26 1 18 13" fill="none"/><path d="M2 18L18 7L34 18V46H2Z"/><path d="M2 21L18 11L34 21M2 42H34" fill="none" opacity=".5"/><circle cx="18" cy="15" r="1.4"/><path d="{'M12 25l12 12M12 37l12-12' if i>=7 else 'M10 31l6 6 10-13'}" fill="none" stroke-width="2.5"/></svg>''' for i in range(11))+'''</div><div class="bh-counts"><span>7 exact matches</span><span>4 broader only</span></div>'''

def block(key,r,num,ids,base="bathhouse/",eyeline=None,label=None,start="short-version",summary=True):
    sigil=re.search(r"^  "+key+r": '(.*?)',", (HERE.parent/'ink.js').read_text(),re.M)[1]
    assert len(ids) == len(r["trail"].split("|")), (key, ids)
    eyeline=eyeline or f'Case study {num:02} &nbsp;·&nbsp; {r["subject"]}'
    label=label or f'Case study {num:02} &nbsp;·&nbsp; {r["title"]}'
    chapters=''.join(f'<li><a href="#{anchor}"><small>{i:02}</small>{label}</a></li>' for i,(anchor,label) in enumerate(zip(ids,r["trail"].split('|'))))
    terms=''.join(f'<div><dt>{term}</dt><dd>{meaning}</dd></div>' for term,meaning in r['terms'])
    short=(f'''<div class="bh-summary" id="short-version">
  <div class="bh-intro"><div class="bh-label">{icon('star')} The short version</div><h2>{r["heading"]}</h2><p>{r["takeaway"]}</p></div>
  <div class="bh-figure"><div class="bh-label">{r["caption"]}</div>{graphic(key)}
    <details><summary>How to read this figure</summary><p>{r["explain"]}</p></details>
  </div>
</div>
''') if summary else ''
    first=f'<a class="bh-first" href="#short-version">{icon("star")} The short version</a>' if summary else ''
    return f'''<!-- bathhouse:begin -->
<div id="study-start" class="bh-cover" data-project="{key}">
  <div class="bh-landscape" aria-hidden="true">
    <div class="bh-painting">
      <img class="bh-art" src="{base}{r["art"]}.jpg" fetchpriority="high" alt="">
      <canvas class="bh-air" width="1200" height="675"></canvas>
      <img class="bh-friend" alt="" src="{base}{r["companion"]}.png">
      <img class="bh-visitor" alt="" src="{base}{r["other"]}.png">
    </div>
  </div>
  <div class="bh-bar">
    <a class="bh-home" href="#study-start">{icon("back")}<span>{r["room"]}</span></a>
    <span class="bh-current">{r["title"]}</span>
    <button class="bh-contents" aria-haspopup="dialog" aria-label="Contents" data-open="chapters">{icon("book")}<span>Contents</span></button>
    <button class="bh-quiet" aria-pressed="false" aria-label="Quiet mode">{icon("moon")}<span>Quiet mode</span></button>
    <i class="bh-progress"></i>
  </div>
  <div class="bh-copy">
    <div class="bh-eyeline"><i></i>{eyeline}</div>
    <div class="bh-title">{r["title"]}<svg class="bh-seal" viewBox="0 0 64 64" aria-hidden="true">{sigil}</svg></div>
    <svg class="bh-swash" aria-hidden="true" viewBox="0 0 310 13"><path d="M0 7Q8 2 24 3L206 1l96 3-59 1 67 3-118-1 45 3-163-1-53 3Z"/><path d="M12 11L278 8 42 12Z"/></svg>
    <p>{r["q"]}</p>
    <div class="bh-actions"><a href="#{start}">Start reading {icon('down')}</a><a href="#{r["result"]}">See results {icon("right")}</a></div>
  </div>
  <button class="bh-host" data-open="guide" aria-haspopup="dialog"><img alt="" src="{base}{r["guide"]}.png"><span>{icon("star")} Ask the {r["name"]}</span></button>
  <svg class="bh-edge" viewBox="0 0 1440 20" preserveAspectRatio="none" aria-hidden="true"><path d="M0 10q55-6 135-4l-9 1 89-2 80 2 73-2 116 5-32-2 192 5 90-2 17 1 48-4 79-1 50-3 94 2-14-1 109 3 57-2 122 5-15-2 159 1v16H0Z"/></svg>
</div>
{short}<dialog class="bh-dialog" id="chapters" aria-labelledby="bh-contents-title">
  <form method="dialog"><button aria-label="Close">{icon('close')}</button></form>
  <div class="bh-label">{label}</div><h2 id="bh-contents-title">Contents</h2>
  <nav aria-label="Jump to chapter">{first}<ol>{chapters}</ol></nav>
  <button class="bh-ask" data-open="guide"><img src="{base}{r["guide"]}.png" alt="">Ask the {r["name"]} {icon('right')}</button>
</dialog>
<dialog class="bh-dialog" id="guide" aria-labelledby="bh-guide-title">
  <form method="dialog"><button aria-label="Close">{icon('close')}</button></form>
  <div class="bh-guide-head"><img src="{base}{r["guide"]}.png" alt=""><div><div class="bh-label">{r["title"]}</div><h2 id="bh-guide-title">A reader’s guide</h2></div></div>
  <dl>{terms}</dl><nav class="bh-jumps" aria-label="Reading shortcuts"><a href="#{r["method"]}">How it works {icon('right')}</a><a href="#{r["result"]}">Results {icon('right')}</a><a href="#{r["limits"]}">Limits {icon('right')}</a></nav>
</dialog>
<!-- bathhouse:end -->'''

def build(key, r, num):
    docs=ROOT/('cohort_atlas' if key=='cohort' else key)/'docs'
    dest=docs/'bathhouse'
    dest.mkdir(exist_ok=True)
    for f in ('reader.css','reader.js','paper.svg'):
        shutil.copyfile(HERE/f,dest/f)
    if key in ('folio','cohort'):
        for f in ('garden.js','garden.css'):
            shutil.copyfile(HERE/f,dest/f)
    shutil.copyfile(ART/f'place-{r["art"]}.jpg',dest/f'{r["art"]}.jpg')
    for role in ('guide','companion','other'):
        file=r[role]+'.png'
        shutil.copyfile(ART/file,dest/file)
    page=docs/'case-study.html'
    text=page.read_text()
    if '<!-- bathhouse:begin -->' not in text:
        text=text.replace('</head>','''<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Shippori+Mincho:wght@700;800&amp;family=Zen+Maru+Gothic:wght@500;700&amp;display=swap">
<link rel="stylesheet" href="bathhouse/reader.css">
<script defer src="bathhouse/reader.js"></script>
</head>''')
        text=text.replace('<body>',f'<body data-room="{key}">\n<!-- bathhouse:begin --><!-- bathhouse:end -->')
        if key in ('cohort','bedline'):
            # The editorial layout: sections live in .wrap, so reader.js needs a .bh-pages to append into.
            text=text.replace('<header class="mast">','<header class="mast" id="overview">')
            text=text.replace('<div class="wrap">','<div class="wrap">\n  <div class="bh-pages">').replace('</footer>\n\n</div>', '</footer>\n  </div>\n</div>')
        if key=='cohort':
            text=text.replace('  function targetProgress() {', """  window.addEventListener('study-motion', function (event) {
    reduced = event.detail.quiet;
    if (reduced) {
      shown = target = 1;
      running = false;
      render(1);
    } else onScroll();
  });

  function targetProgress() {
    if (reduced) return 1;""").replace('return clamp(window.scrollY / Math.max(260, top));', """var travel = Math.min(top, Math.max(260, window.innerHeight * 0.8));
    return clamp(1 - (top - window.scrollY - 80) / travel);""")
    ids=['overview']+re.findall(r'<section (?:class="sect" )?id="([^"]+)"',text)
    text=re.sub(r'<!-- bathhouse:begin -->.*?<!-- bathhouse:end -->',lambda _:block(key,r,num,ids),text,flags=re.S)
    # Keep the new notes outside the author's heading and prose.
    text=re.sub(r'<!-- note:begin -->.*?<!-- note:end -->\n', '', text, flags=re.S)
    for i,(which, title, spirit) in enumerate([
        ('method','How the test works','companion'),
        ('result','Reading the results','guide'),
        ('limits','What to keep in mind','other')
    ]):
        note = (f'<!-- note:begin --><aside class="bh-note">'
                f'<img loading="lazy" alt="" src="bathhouse/{r[spirit]}.png">'
                f'<div><strong>{title}</strong>{NOTES[key][i]}</div>'
                '</aside><!-- note:end -->\n')
        heading = re.search(r'<section [^>]*id="'+r[which]+r'"[^>]*>\s*<div class="sect(?:ion)?-head[^"]*">.*?</h2>.*?</div>\n',text,re.S)
        if not heading:
            raise ValueError(f"Missing heading for {key}/{which}")
        text=text[:heading.end()]+note+text[heading.end():]
    page.write_text(text)

PLANS = {
    "bedline": dict(page="plans/plan-04-simulate-capacity.html", eyeline="Plan 04 &nbsp;·&nbsp; The simulation plan",
        label="Plan 04 &nbsp;·&nbsp; Bedline", start="overview", method="system", result="result", limits="boundaries"),
}

def dress_plan(key, r, num):
    p = PLANS[key]
    page = ROOT/('cohort_atlas' if key=='cohort' else key)/'docs'/p["page"]
    text = page.read_text()
    if '<!-- bathhouse:begin -->' not in text:
        text = text.replace('</head>','''<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Shippori+Mincho:wght@700;800&amp;family=Zen+Maru+Gothic:wght@500;700&amp;display=swap">
<link rel="stylesheet" href="../bathhouse/reader.css">
<style>/* The plan's "Where this step sits" section shares the id the case studies give their progress bar. */
[data-room] section#progress{display:grid}</style>
<script defer src="../bathhouse/reader.js"></script>
</head>''')
        text = text.replace('<body>', f'<body data-room="{key}">\n<!-- bathhouse:begin --><!-- bathhouse:end -->')
    # The rail lists the plan's own top-level contents, in its own words.
    toc = re.search(r'<nav class="toc".*?</nav>', text, re.S)[0]
    sections = {'overview'} | set(re.findall(r'<section id="([^"]+)"', text))
    pairs = [(i, t) for i, t in re.findall(r'<li><a href="#([^"]+)">([^<]+)</a>', toc) if i in sections]
    rr = {**r, "trail": "|".join(t for _, t in pairs), "method": p["method"], "result": p["result"], "limits": p["limits"]}
    cover = block(key, rr, num, [i for i, _ in pairs], base="../bathhouse/", eyeline=p["eyeline"], label=p["label"], start=p["start"], summary=False)
    text = re.sub(r'<!-- bathhouse:begin -->.*?<!-- bathhouse:end -->', lambda _: cover, text, flags=re.S)
    page.write_text(text)

if __name__ == '__main__':
    for i,(k,r) in enumerate(ROOMS.items(),1):
        build(k,r,i)
        if k in PLANS:
            dress_plan(k,r,i)
