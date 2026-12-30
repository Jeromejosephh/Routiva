//turns gym shorthand like "Tri Pushdown" or "RDLs" into the name the app already uses

const SHORT: Record<string, string> = {
  db: "dumbbell", dbs: "dumbbell", dumbell: "dumbbell", bb: "barbell", kb: "kettlebell",
  oh: "overhead", tri: "tricep", bi: "bicep", ext: "extension", rev: "reverse", incl: "incline",
  flye: "fly", flies: "fly", flyes: "fly", calves: "calf", delts: "delt", pulldowns: "pulldown",
};

const JOINED: [RegExp, string][] = [
  [/\blat(eral)?s? raises?\b/g, "lateral raise"],
  [/\bpush downs?\b/g, "pushdown"],
  [/\bpull downs?\b/g, "pulldown"],
  [/\b(pull|push|chin|sit|step)ups?\b/g, "$1 up"],
  [/\bskullcrushers?\b/g, "skull crusher"],
  [/\bdead lifts?\b/g, "deadlift"],
  [/\bpec dec?ks?\b/g, "pec deck"],
];

const singular = (word: string) =>
  /(ch|ss)es$/.test(word) ? word.slice(0, -2) : /[^s]s$/.test(word) ? word.slice(0, -1) : word;

function keyOf(name: string): string {
  let text = name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  for (const [pattern, to] of JOINED) text = text.replace(pattern, to);
  const words = text.split(" ").map((word) => SHORT[word] ?? SHORT[singular(word)] ?? singular(word));
  return [...new Set(words)].sort().join(" ");
}

//the app's name, then other things people write for it
const ALSO: Record<string, string> = {
  "Bench Press": "bench, flat bench, barbell bench, barbell bench press, flat barbell bench press, flat bench press, bp",
  "Incline Bench Press": "incline bench, incline barbell bench press, incline barbell press",
  "Dumbbell Bench Press": "db bench, db press, flat db press, flat db bench, flat dumbbell bench press",
  "Incline Dumbbell Press": "incline db, incline db bench, incline dumbbell bench press",
  "Smith Machine Bench Press": "smith bench, smith bench press, smith machine bench",
  "Incline Smith Press": "incline smith, incline smith machine, incline smith machine press, smith incline press, incline smith bench press, incline smith machine bench press",
  "Chest Press Machine": "machine chest press",
  "Pec Fly": "fly, pec deck, pec deck fly, machine fly, chest fly, chest fly machine, pec fly machine",
  "Cable Fly": "cable crossover, cable chest fly",
  "Push-ups": "press ups",
  Dips: "dip, chest dips, tricep dips",
  Deadlift: "dl, conventional deadlift, barbell deadlift",
  "Lat Pulldown": "pulldown, lat pull, cable lat pulldown, lats pulldown",
  "Barbell Row": "bent over row, bent over barbell row, bor, pendlay row",
  "Dumbbell Row": "one arm db row, 1 arm db row, single arm db row, single arm row",
  "Seated Cable Row": "cable row, seated row",
  "Overhead Press": "ohp, military press, barbell overhead press, standing overhead press, barbell shoulder press",
  "Dumbbell Shoulder Press": "db overhead press, seated db press, seated db shoulder press",
  "Shoulder Press Machine": "machine shoulder press",
  "Lateral Raise": "side raise, db lateral raise, side lateral raise, laterals",
  "Rear Delt Fly": "rear delts, reverse pec deck, reverse fly, rear fly",
  "Bicep Curl": "curl, curls, db curl, db bicep curl",
  "Preacher Curl": "preachers",
  "Hammer Curl": "hammers, db hammer curl",
  "Triceps Pushdown": "pushdown, rope pushdown, cable pushdown, tricep rope pushdown, cable tricep pushdown, tricep press down",
  "Overhead Triceps Extension": "overhead extension, overhead tricep, overhead tricep extension bar, overhead cable tricep extension, cable overhead tricep extension",
  "Skull Crushers": "ez bar skull crusher, lying tricep extension",
  "Close-Grip Bench Press": "cgbp, close grip bench",
  "Back Squat": "squat, barbell squat, barbell back squat",
  "Hack Squat": "hacks, hack squat machine",
  "Leg Extension": "quad extension, leg extension machine",
  "Leg Curl": "hamstring curl, ham curl, lying leg curl, seated leg curl",
  "Romanian Deadlift": "rdl, barbell rdl, barbell romanian deadlift",
  "Stiff-Leg Deadlift": "sldl, stiff legged deadlift, straight leg deadlift",
  "Bulgarian Split Squat": "bss, bulgarians, split squat",
  "Hip Thrust": "barbell hip thrust",
  "Hip Abduction": "abduction, abductor, hip abductor",
  "Hip Adduction": "adduction, adductor, hip adductor",
  "Calf Raise": "calf, standing calf raise",
  Hyperextension: "back extension, hyper",
  "Ab Crunch Machine": "ab crunch, machine crunch",
  "Cable Crunch": "cable ab crunch, kneeling cable crunch",
  "Hanging Leg Raise": "leg raise, hlr",
};
const aliases = new Map(
  Object.entries(ALSO).flatMap(([name, list]) => list.split(",").map((also) => [keyOf(also), name]))
);

//"sled push" and "SLED PUSH" become "Sled Push". Short ones such as DB and EZ stay
function tidy(name: string): string {
  const isShouting = name === name.toUpperCase();
  return name.replace(/[\p{L}']+/gu, (word) => {
    if (/^(db|bb|kb|ez|jm|rdl)$/i.test(word)) return word.toUpperCase();
    return word[0].toUpperCase() + (isShouting ? word.slice(1).toLowerCase() : word.slice(1));
  });
}

export function nameFinder(known: string[]) {
  const byKey = new Map<string, string>();
  //the person's own names come first, so they win
  for (const name of known) if (!byKey.has(keyOf(name))) byKey.set(keyOf(name), name);

  const find = (name: string) => byKey.get(keyOf(name)) ?? aliases.get(keyOf(name));
  return { find, nameFor: (name: string) => find(name) ?? tidy(name) };
}
