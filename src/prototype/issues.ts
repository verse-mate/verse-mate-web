import manifest0 from "./noticket-93-design/prototype.json";
import fixtures0_0 from "./noticket-93-design/fixtures/open.json";

type Issue = {
  manifest: { screens: { name: string; states: { name: string; route: string; fixtures: string; setup?: string[] }[] }[] };
  fixtures: Record<string, Record<string, unknown>>;
};

const issues: Issue[] = [
  {
    manifest: manifest0,
    fixtures: {
      "open": fixtures0_0,
    },
  },
];

export default issues;
