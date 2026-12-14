// Fills a local database with example recipes for development and screenshots.
// Usage: bun scripts/seed.ts [base-url]   (default http://localhost:3000)
const base = process.argv[2] ?? "http://localhost:3000";
const token = process.env.MAT_API_TOKEN;

const examples = [
  {
    title: "Linsesuppe med sitron og spisskummen",
    description: "Eksempeloppskrift. En rask, mettende suppe av røde linser som blir kremet uten fløte.",
    servings: 4,
    times: { prep: 10, cook: 30 },
    ingredients: [
      { items: ["2 ss olivenolje", "1 løk, finhakket", "2–3 fedd hvitløk, presset", "1 ½ ts malt spisskummen", "300 g røde linser, skylt", "1 l grønnsakskraft", "1 boks hakkede tomater"] },
      { section: "Til servering", items: ["1 sitron", "1 dl gresk yoghurt", "Frisk koriander", "Salt og pepper"] },
    ],
    steps: [
      { items: [
        "Varm oljen i en stor gryte og fres løken på middels varme i 5 minutter, til den er myk og blank.",
        "Tilsett hvitløk og spisskummen og la det frese i 1 minutt, til det dufter.",
        "Hell i linser, kraft og tomater. Kok opp, skru ned varmen og la suppen småkoke i 20 minutter, til linsene har gått i oppløsning.",
        "Kjør suppen glatt med en stavmikser. Smak til med saften av en halv sitron, salt og pepper.",
        "Server med en skje yoghurt, koriander og sitronbåter.",
      ] },
    ],
    notes: "Suppen tykner når den står. Spe med litt vann når den varmes opp igjen.\n\n- Holder seg 4 dager i kjøleskapet\n- Kan fryses",
    tags: ["suppe", "vegetar", "hverdag"],
    language: "nb",
  },
  {
    title: "Ovnsbakt torsk med brunt smør og poteter",
    description: "Eksempeloppskrift. Klassisk søndagsmiddag med lite oppvask.",
    servings: 4,
    times: { prep: 15, cook: 35 },
    ingredients: [
      { items: ["800 g torskefilet", "1 kg småpoteter", "100 g smør", "2 ss kapers", "½ bunt persille", "1 sitron", "Salt"] },
    ],
    steps: [
      { items: [
        "Sett ovnen på 200 °C. Kok potetene i lettsaltet vann i 20 minutter.",
        "Legg torsken i en smurt ildfast form, dryss over salt og bak midt i ovnen i 12–15 minutter.",
        "Brun smøret i en kjele til det lukter nøtt og er gyllent, ca. 4 minutter. Tilsett kapers.",
        "Hell smøret over fisken og strø over hakket persille. Server med potetene og sitronbåter.",
      ] },
    ],
    tags: ["fisk", "middag"],
    language: "nb",
  },
  {
    title: "Overnight oats med eple og kanel",
    description: "Eksempeloppskrift. Frokost som lager seg selv i kjøleskapet.",
    servings: 2,
    times: { prep: 5 },
    ingredients: ["2 dl havregryn", "3 dl melk", "1 dl yoghurt", "1 eple, revet", "1 ts kanel", "1 ss honning"],
    steps: ["Bland alt i en bolle eller to glass.", "Sett i kjøleskapet over natten, minst 6 timer.", "Rør om og topp med mer eple."],
    tags: ["frokost", "vegetar"],
    language: "nb",
  },
  {
    title: "Kyllinggryte med kokosmelk og grønne bønner",
    description: "Eksempeloppskrift. Mild karri på en halvtime.",
    servings: 4,
    times: { total: 40 },
    ingredients: ["600 g kyllinglår uten skinn", "1 boks kokosmelk", "2 ss rød karripasta", "200 g grønne bønner", "1 lime", "Ris til servering"],
    steps: ["Del kyllingen i biter og brun den i en vid gryte.", "Rør inn karripasta og kokosmelk, og la det koke i 15 minutter.", "Tilsett bønnene de siste 5 minuttene. Smak til med lime."],
    tags: ["middag", "kylling"],
    language: "nb",
  },
];

for (const recipe of examples) {
  const res = await fetch(`${base}/api/recipes`, {
    method: "POST",
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(recipe),
  });
  const body = (await res.json()) as { url?: string; error?: string };
  console.log(res.status, body.url ?? body.error);
}
export {};
