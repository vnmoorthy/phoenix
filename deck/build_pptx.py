"""Build deck/PHOENIX.pptx from the rendered motion-deck slides, with transitions + speaker notes."""
from pathlib import Path
from lxml import etree
from pptx import Presentation
from pptx.util import Emu

D = Path(__file__).resolve().parent
NOTES = [
    "Every AI agent you've shipped is one kill -9 away from starting over. This is PHOENIX: a chaos observatory that proves your agent won't quit.",
    "Agents run long, expensive, multi-step jobs. Processes die: deploys, OOM kills, spot preemption, 429 storms. A naive agent restarts from step one. It pays for every token twice and repeats side effects such as double charges and double refunds.",
    "Durability is invisible until it fails. So we made failure the demo: chaos engineering, for agents.",
    "PHOENIX runs a real six-role AI crew as a durable Diagrid workflow, renders it as a 3D constellation, gives you a KILL button, races a naive Ghost Twin, proves everything in a Resume Ledger, and grades it with a Durability Scorecard.",
    "Under the hood: FastAPI with a supervisor that spawns, SIGKILLs and resurrects workers. Diagrid Catalyst runs the Dapr workflow, with the instance ID as the run ID. Every step is an activity with a 6x retry policy, the scouts fan out with when_all, and human sign-off is a durable external event. Kill the worker and Catalyst replays history, so completed activities are never re-executed.",
    "It's a real crew. The Planner splits the mission, and three Scouts fan out in parallel, each buying a paid dataset exactly once with an idempotency key. The Analyst MERGEs facts into a Relate (Neo4j) graph, and a Cypher query picks the focus. The Writer drafts, the Critic rejects round 1 at 7/10 with three fixes, and approves round 2. Then the human gate, then an idempotent publish.",
    "LIVE: switch to the app and press K. SIGKILL mid-thought, then a resurrect 3 seconds later on the same run ID, resuming mid-mission. The ledger shows PID A did the first steps and PID B the rest, with zero steps redone. The ghost went back to zero.",
    "From our measured run: one kill made the ghost re-buy all 3 datasets and re-run its steps, $3.01 versus $1.50. At 10k runs a day with 5% interrupted, that's about $274k a year in duplicate charges avoided, plus zero duplicate side effects.",
    "Built on durable primitives: Diagrid Catalyst and Dapr workflows (retries, fan-out, external events, history replay), with Diagrid's own console showing the run as COMPLETED. Relate by Neo4j for Cypher memory. A crew pattern with a real Critic. Next: a plug-in SDK to chaos-test any agent, a CI durability gate, Nasiko traces and multi-region failover.",
    "Agents that won't quit. PHOENIX. Zero steps redone, zero duplicate charges, same run ID with a new PID. The code is at github.com/vnmoorthy/phoenix, and there's a live demo. Break your agents on purpose.",
]
TRANS = ["fade"] * 10
TRANS[6] = "zoom"   # the kill slide
TRANS[0] = "fade_black"

prs = Presentation()
prs.slide_width, prs.slide_height = Emu(12192000), Emu(6858000)  # 16:9
blank = prs.slide_layouts[6]
P = "http://schemas.openxmlformats.org/presentationml/2006/main"
for i in range(10):
    s = prs.slides.add_slide(blank)
    img = D / "slides" / f"slide-{i + 1:02d}.jpg"
    s.shapes.add_picture(str(img), 0, 0, width=prs.slide_width, height=prs.slide_height)
    s.notes_slide.notes_text_frame.text = NOTES[i]
    # transition (inserted right after cSld/clrMapOvr per the schema order)
    t = etree.SubElement(s._element, f"{{{P}}}transition")
    t.set("spd", "slow")
    if TRANS[i] == "zoom":
        etree.SubElement(t, f"{{{P}}}zoom")
    elif TRANS[i] == "fade_black":
        f = etree.SubElement(t, f"{{{P}}}fade"); f.set("thruBlk", "1")
    else:
        etree.SubElement(t, f"{{{P}}}fade")
    # move transition before any timing/extLst element
    for tag in ("timing", "extLst"):
        el = s._element.find(f"{{{P}}}{tag}")
        if el is not None:
            s._element.remove(t); el.addprevious(t); break
prs.save(D / "PHOENIX.pptx")
chk = Presentation(D / "PHOENIX.pptx")
print("slides:", len(chk.slides), "| notes on all:", all(sl.has_notes_slide and sl.notes_slide.notes_text_frame.text for sl in chk.slides))
