import manifest0 from "./noticket-93-design/prototype.json";
import fixtures0_0 from "./noticket-93-design/fixtures/full.json";
import fixtures0_1 from "./noticket-93-design/fixtures/hidden-host.json";
import fixtures0_2 from "./noticket-93-design/fixtures/host-alone.json";
import fixtures0_3 from "./noticket-93-design/fixtures/load-error.json";
import fixtures0_4 from "./noticket-93-design/fixtures/longest.json";
import fixtures0_5 from "./noticket-93-design/fixtures/open.json";
import fixtures0_6 from "./noticket-93-design/fixtures/started.json";
import fixtures0_7 from "./noticket-93-design/fixtures/unavailable.json";

type Issue = {
  manifest: { screens: { name: string; states: { name: string; route: string; fixtures: string; setup?: string[] }[] }[] };
  fixtures: Record<string, Record<string, unknown>>;
};

const issues: Issue[] = [
  {
    manifest: manifest0,
    fixtures: {
      "full": fixtures0_0,
      "hidden-host": fixtures0_1,
      "host-alone": fixtures0_2,
      "load-error": fixtures0_3,
      "longest": fixtures0_4,
      "open": fixtures0_5,
      "started": fixtures0_6,
      "unavailable": fixtures0_7,
    },
  },
];

export default issues;
