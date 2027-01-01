import { nameFinder } from "@/lib/exercise-names";
import { MAX_WEIGHT_KG } from "@/lib/limits";
import { DEFAULT_REPS, emptyDay, type OneSet, type RoutineDay, type RoutineExercise } from "@/lib/routine";
import { toKg, type WeightUnit } from "@/lib/workout";

//reads a routine or workout log written as plain text. It never leaves the device

export type NotesResult = {
  days: RoutineDay[];
  renamed: { from: string; to: string }[];
  check: string[]; //read, but it could mean something else
  skipped: string[]; //couldn't be read
};

export const MAX_NOTES = 20_000;
const MAX_LINE = 500;

type Unit = WeightUnit | null;
type Numbers = {
  sets?: number;
  low?: number;
  high?: number;
  each?: { weight: number | null; reps: number }[]; //sets written one by one
  weight?: number;
  unit: Unit;
  unsure?: string;
};
type Item = Numbers & { written: string };
type Day = { name: string; weekdays: number[]; date: number | null; goal: [number, number] | null; notes: string[]; items: Item[] };

const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const WEEKDAY = /\b(sun|mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?)(?:day)?s?\b/gi;
const MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
const MONTH = "(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*";
const DATES = [
  /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/i,
  new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+${MONTH}\\b,?(?:\\s+(\\d{4}))?`, "i"),
  new RegExp(`\\b${MONTH}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b,?(?:\\s+(\\d{4}))?`, "i"),
  /\b(\d{1,2})[/.](\d{1,2})(?:[/.](\d{2,4}))?\b/,
];
const DAY_WORDS = new Set(
  ("push pull leg legs upper lower full body chest back shoulder shoulders arm arms bi bis bicep biceps tri tris tricep triceps " +
    "core abs glute glutes quad quads ham hams hamstring hamstrings delts torso posterior anterior chain day workout session gym " +
    "a b c d e i ii iii iv and heavy light volume power hypertrophy strength rest off cardio conditioning week routine split focused focus only")
    .split(" ")
);
const PROSE = /\b(warm ?-?up|cool ?-?down|stretch(es|ing)?|treadmill|cardio|walk|run|bike|rower)\b|^rest\b.*\d/i;

const N = "(\\d+(?:\\.\\d+)?)";
const KG = "(kgs?|kilos?|lbs?|pounds?)";
const unitOf = (text: string | undefined): Unit => (!text ? null : /^k/i.test(text) ? "kg" : "lb");

function clean(line: string): string {
  return line
    .normalize("NFKC")
    .replace(/[\u200B-\u200F\u2060\uFE0F\uFFFD]|\p{Extended_Pictographic}/gu, "")
    .replace(/[‐-―−]/g, "-")
    .replace(/→|=>/g, "->")
    .replace(/(?<=[\d\s)])[×✕✖*xX](?=\s*(?:\d|amrap|max|fail|f\b))/gi, "x")
    .replace(/(\d),(\d+)(?=\s*(?:kg|lb))/gi, (all, a, b) => (b.length <= 2 ? `${a}.${b}` : all))
    .replace(/(\d)\s+to\s+(\d)/gi, "$1-$2")
    .trim();
}

const withoutBullet = (line: string) =>
  line
    .replace(/^(?:[-•◦▪●○*+>]\s*)?\[[ xX✓]?\]\s*/, "")
    .replace(/^(?:[-•◦▪●○*+>]\s+|[•◦▪●○]|\d{1,2}[.)]\s+|[A-H]\d[.):]*\s+)/, "");

//takes the numbers out of a line, and gives back what's left as the name
function readNumbers(line: string): { name: string; numbers: Numbers | null } {
  const out: Numbers = { unit: null };
  let found = false;
  let text = ` ${line} `
    .replace(/\(([^)]*)\)/g, (_, inside: string) => (/\d/.test(inside) ? ` ${inside} ` : ` (${inside}) `))
    .replace(/@?\s*rpe\s*:?\s*\d+(\.\d+)?(-\d+(\.\d+)?)?/gi, " ")
    .replace(/\b\d+(-\d+)?\s*rir\b/gi, " ")
    .replace(/@?\s*\d+(-\d+)?\s*%/g, " ")
    .replace(/\brest:?\s*\d[\d:.-]*\s*(s|secs?|seconds?|m|mins?|minutes?)?\b/gi, " ")
    .replace(/\b(each|per)\s+(side|hand|arm|leg|db|dumbbell)\b|\bea\b\.?|\beach\b/gi, " ")
    //"3 sets of 8 reps" and friends become 3x8
    .replace(/\bset\s*\d+\s*[:.-]?/gi, " ")
    .replace(/\bsets?\s*[:=]\s*(\d+)/gi, "$1 sets")
    .replace(/\breps?\s*[:=]\s*(\d+(?:-\d+)?)/gi, "$1 reps")
    .replace(/(\d+(?:-\d+)?)\s*reps?\s*(?:x|for|,)?\s*(\d+)\s*sets?\b/gi, "$2x$1")
    .replace(/(\d+)\s*(?:sets?|s)\s*(?:of|x|,|-|\/|@)?\s*(\d+(?:-\d+)?)(?![\d.]|\s*(?:kg|lb|kilo|pound|x))\s*(?:reps?|r)?\b/gi, "$1x$2");

  //"OHP 40 8 8 6" is a weight and its reps, and "Bench 3 8 60" is sets, reps and weight
  text = text.replace(/(?<=\p{L}\)?\s+)\d+(?:\.\d+)?(?:\s+\d+(?:\.\d+)?){2,}\s*$/u, (row) => {
    const [first, ...rest] = row.trim().split(/\s+/).map(Number);
    if (first > Math.max(...rest)) return `@${first} ${rest.join(",")} `;
    return rest.length === 2 && first <= 10 ? `${first}x${rest[0]} @${rest[1]} ` : row;
  });

  const take = (pattern: RegExp, apply: (match: RegExpMatchArray) => boolean | void) => {
    const match = text.match(pattern);
    if (!match || apply(match) === false) return false;
    text = text.replace(match[0], " | ");
    found = true;
    return true;
  };
  const reps = (value: string) => {
    const [low, high = low] = value.split("-").map(Number);
    [out.low, out.high] = [Math.min(low, high), Math.max(low, high)];
  };

  take(/(\d+)\s*x\s*(?:amrap|max|failure|fail|f)\b/i, (m) => void (out.sets = +m[1]));
  take(/(\d+)\s*x\s*(\d+)\s*(s|secs?|seconds?|m|mins?|minutes?)\b/i, (m) => {
    out.sets = +m[1];
    out.unsure = "is timed, and Routiva counts reps";
  });

  //60kg 8, 8, 6 or 60/65/70kg x 8/8/6
  const list = (value: string) => value.split(/[,/]/).map(Number);
  let weights: number[] | null = null;
  take(new RegExp(`(?<![\\d.x]|x\\s)(\\d+(?:\\.\\d+)?(?:\\s*[/,]\\s*\\d+(?:\\.\\d+)?)+)\\s*${KG}`, "i"), (m) => {
    const values = list(m[1]);
    out.unit = unitOf(m[2]);
    //8, 8, 7, 60kg is three sets and then the weight
    if (values[values.length - 1] > values[0] * 2.5) {
      out.weight = values.pop();
      out.each = values.map((r) => ({ weight: null, reps: r }));
    } else weights = values;
  });
  const hasUnit = new RegExp(`${N}\\s*${KG}`, "i").test(text) || weights !== null;
  take(/(?:x\s*)?(?<![\d.])(\d+(?:\s*[,/]\s*\d+)+)(?![\d.]|\s*(?:x|kg|lb))/i, (m) => {
    const each = list(m[1]);
    if (each.some((r) => r < 1 || r > 50) || (each.length === 2 && !hasUnit && !text.includes("@") && !/^x/i.test(m[0]))) return false;
    out.each = each.map((r, i) => ({ weight: weights ? weights[Math.min(i, weights.length - 1)] : null, reps: r }));
  });

  //every "a x b" and "a x b x c"
  const chain = new RegExp(`(?<![\\d.])${N}\\s*${KG}?\\s*(?:x|\\bfor\\b)\\s*(\\d+(?:\\.\\d+)?(?:-\\d+)?)\\s*${KG}?(?:reps?)?(?:\\s*(?:x|@)\\s*${N}\\s*${KG}?)?`, "gi");
  const chains = [...text.matchAll(chain)];
  if (chains.length && !out.each) {
    const rest = text.replace(chain, " | ");
    const weightElsewhere = new RegExp(`${N}\\s*${KG}|@\\s*\\d|(?:^|\\|)\\s*\\d+(?:\\.\\d+)?\\s*(?:\\||$)|\\s\\d+(?:\\.\\d+)?\\s*(?:\\||$)`, "i").test(rest);
    const manyAreWeights = chains.length > 1 && chains.some((m) => +m[1] > 5 || m[1].includes("."));
    const each: NonNullable<Numbers["each"]> = [];
    const add = (weight: number | null, value: string, sets: number) => {
      const [low] = value.split("-").map(Number);
      for (let i = 0; i < Math.min(sets, 20); i++) each.push({ weight, reps: low });
      if (chains.length === 1) {
        reps(value);
        out.sets = sets;
        if (weight !== null) out.weight = weight;
      }
    };
    for (const [, a, unitA, b, unitB, c, unitC] of chains) {
      out.unit ??= unitOf(unitA ?? unitB ?? unitC);
      if (unitA) add(+a, b, c ? +c : 1);
      else if (c) {
        if (!unitC && +a > 10 && +a > +c) {
          add(+a, b, +c);
          if (b !== c) out.unsure = "could have its sets and reps the other way round";
        }
        else add(+c, b, +a);
      } else if (unitB) {
        if (+a > 5) add(+b, a, 1);
        else {
          out.sets = +a;
          out.weight = +b;
        }
        if (chains.length === 1) out.unsure = "could mean sets or reps";
      } else if (manyAreWeights || (!weightElsewhere && +a >= 20) || a.includes(".")) add(+a, b, 1);
      else if (+a > 10 && +b <= 6) {
        add(null, a, +b);
      } else if (+a > 10 && !weightElsewhere) {
        add(+a, b, 1);
        out.unsure = "could mean weight or sets";
      } else add(null, b, +a);
    }
    if (chains.length > 1) out.each = each;
    text = rest;
    found = true;
  }

  const bodyweight = /\b(bw|body ?weight)\b/i;
  if (bodyweight.test(text)) {
    text = text.replace(new RegExp(bodyweight, "gi"), " | ");
    found = true;
  }
  //50kg -> 52.5kg means it went up, so the last one counts
  const weight = new RegExp(`(?:->\\s*)?[@+]?\\s*(?<![\\d.])${N}(?:-${N})?\\s*${KG}(?![a-z])`, "i");
  while (take(weight, (m) => {
    out.weight = +m[1];
    out.unit ??= unitOf(m[3]);
  }));
  //a pair of 25s
  if (found && out.weight === undefined) take(/(?<![\d.])(\d+(?:\.\d+)?)s\b/, (m) => void (out.weight = +m[1]));
  take(/(\d+)\s*sets?\b/i, (m) => void (out.sets = +m[1]));
  take(/(\d+(?:-\d+)?)\s*reps?\b/i, (m) => reps(m[1]));
  take(/@\s*(\d+(?:\.\d+)?)s?\b/, (m) => void (out.weight = +m[1]));
  //a number on its own next to the sets, or 8-12 without the word reps
  if (found && out.low === undefined && !out.each) take(/(?<=\s)(\d{1,2}-\d{1,2})(?=\s)/, (m) => reps(m[1]));
  if (found && out.weight === undefined) {
    take(/\|\s*\+?(\d+(?:\.\d+)?)\s*(?=\||$)|\s\+?(\d+(?:\.\d+)?)\s*(?=\||$)/, (m) => void (out.weight = +(m[1] ?? m[2])));
  }

  //Strong and Hevy write "Bench Press (Barbell)"
  const kit: string[] = [];
  const pieces = text
    .replace(/\(([^)]*)\)/g, (_, inside: string) => {
      if (/^(barbell|dumbbell|cable|machine|smith machine|kettlebell|band|ez bar)$/i.test(inside.trim())) kit.push(inside.trim());
      return " ";
    })
    .replace(/\b(amrap|(to )?failure|sets?|reps?)\b/gi, " ")
    .replace(/->|[_@=~]+/g, " ")
    .split("|")
    .map((piece) =>
      piece
        .replace(/\s+/g, " ")
        .replace(/^[\s\-:,.;+/]+|^x(?![a-z])|[\s\-:,.;+/(]+$/gi, "")
        .trim()
    )
    .filter((piece) => /\p{L}/u.test(piece));
  //words after the numbers are usually a comment, unless what's before them is as short as "DB"
  const name = (pieces[0]?.length <= 2 ? pieces.join(" ") : pieces[0]) ?? "";
  return { name: [...kit, name].filter(Boolean).join(" "), numbers: found ? out : null };
}

function readDate(text: string, monthFirst: boolean): { date: number | null; rest: string } {
  for (const [index, pattern] of DATES.entries()) {
    const m = text.match(pattern);
    if (!m) continue;
    const month = (name: string) => MONTHS.indexOf(name.toLowerCase().slice(0, 3)) + 1;
    let [year, mon, day] = [0, 0, 0];
    if (index === 0) [year, mon, day] = [+m[1], +m[2], +m[3]];
    else if (index === 1) [day, mon, year] = [+m[1], month(m[2]), +(m[3] ?? 0)];
    else if (index === 2) [mon, day, year] = [month(m[1]), +m[2], +(m[3] ?? 0)];
    else [day, mon, year] = monthFirst ? [+m[2], +m[1], +(m[3] ?? 0)] : [+m[1], +m[2], +(m[3] ?? 0)];
    if (mon < 1 || mon > 12 || day < 1 || day > 31) continue;
    return { date: (year % 100) * 372 + mon * 31 + day, rest: text.replace(m[0], " ") };
  }
  return { date: null, rest: text };
}

//"Monday - PUSH ____ 07/12" gives Push on Mondays
function readHeading(line: string, monthFirst: boolean) {
  const { date, rest } = readDate(line.replace(/_+/g, " "), monthFirst);
  //"Thursday 10 December" is when it happened, not when they train
  const weekdays = date !== null ? [] : [...rest.matchAll(WEEKDAY)].map((m) => WEEKDAYS.indexOf(m[1].toLowerCase().slice(0, 3)));
  const strip = (text: string) =>
    text
      .replace(/\b(at\s+)?\d{1,2}:\d{2}\s*([ap]m)?\b/gi, " ")
      .replace(/[#*_=~|]+|\(\s*\)/g, " ")
      .replace(/\s+/g, " ")
      .replace(/^[\s\-:,./&()]+|[\s\-:,./&(]+$/g, "")
      .replace(/^\(([^)]*)\)?$/, "$1")
      .trim();
  let name = strip(rest.replace(WEEKDAY, " ")).replace(/^day\s*\w{1,2}\s*[-:.)]\s*(?=\S)/i, "");
  if (!name && weekdays.length) name = strip(rest);
  if (name === name.toUpperCase() || name === name.toLowerCase()) {
    name = name.toLowerCase().replace(/(^|[\s/&-])\p{L}/gu, (c) => c.toUpperCase());
  }
  return { name: name.slice(0, 30).trim(), date, weekdays: [...new Set(weekdays)] };
}

//tables and spreadsheets: each row becomes a normal line
function flattenTables(lines: string[]): string[] {
  let columns: string[] | null = null;
  let lastDay = "";
  return lines.flatMap((line) => {
    const separator = line.includes("\t") ? "\t" : /^\s*\|.*\|\s*$/.test(line) ? "|" : columns && line.includes(",") ? "," : null;
    const isTitles = /\b(exercise|movement|lift|name)\b.*[\t|,].*\b(sets?|reps?|weight|load|kg|lbs?)\b/i.test(line);
    if (!separator && !isTitles) {
      if (!line.trim()) columns = null;
      return [line];
    }
    const cells = line.replace(/^\s*\||\|\s*$/g, "").split(separator ?? ",").map((cell) => cell.trim());
    if (isTitles) {
      columns = cells.map((cell) => cell.toLowerCase());
      return [];
    }
    if (cells.every((cell) => /^[\s:-]*$/.test(cell))) return [];
    const at = (pattern: RegExp) => cells[columns?.findIndex((title) => pattern.test(title)) ?? -1] ?? "";
    let [day, name, sets, reps, weight] = [at(/^(day|workout|session)/), at(/exercise|movement|lift|^name/), at(/^sets?/), at(/reps?/), at(/weight|load|kg|lb/)];
    if (!columns) {
      [day, name] = ["", cells[0]];
      const numbers = cells.slice(1).filter(Boolean);
      if (numbers.length < 2 || !numbers.every((cell) => /^[\d.-]+\s*(kg|lbs?)?$/i.test(cell))) return [cells.join("  ")];
      [sets, reps, weight = ""] = numbers;
    }
    const unit = /lb/i.test(columns?.join() ?? "") ? "lb" : /kg/i.test(columns?.join() ?? "") ? "kg" : "";
    const scheme = sets && reps ? `${sets}x${reps}` : sets ? `${sets} sets` : reps && `${reps} reps`;
    const load = /^[\d.]+$/.test(weight) ? (unit ? `${weight}${unit}` : `@ ${weight}`) : weight;
    const row = `${name} ${scheme} ${load}`;
    const heading = day && day !== lastDay ? ["", `# ${day}`] : [];
    lastDay = day || lastDay;
    return [...heading, row];
  });
}

//a log has the same day many times, so only the newest is the routine
function keepLatest(days: Day[], nameFor: (name: string) => string, check: string[]): Day[] {
  const kept: Day[] = [];
  const times = new Map<Day, number>();
  for (const day of days) {
    const names = new Set(day.items.map((item) => nameFor(item.written).toLowerCase()));
    const index = kept.findIndex((other) => {
      if (!day.name || other.name.toLowerCase() !== day.name.toLowerCase()) return false;
      const shared = other.items.filter((item) => names.has(nameFor(item.written).toLowerCase()));
      return shared.length * 2 >= Math.min(names.size, other.items.length);
    });
    if (index === -1) {
      kept.push(day);
      continue;
    }
    const other = kept[index];
    const isOlder = day.date !== null && other.date !== null && day.date < other.date;
    const newest = isOlder ? other : { ...day, weekdays: day.weekdays.length ? day.weekdays : other.weekdays };
    times.set(newest, (times.get(other) ?? 1) + 1);
    kept[index] = newest;
  }
  for (const [day, count] of times) {
    if (kept.includes(day)) check.push(`${day.name} was there ${count} times, so we used the ${day.date ? "newest" : "last"} one`);
  }
  return kept;
}

const clamp = (value: number, most: number) => Math.min(Math.max(Math.round(value), 1), most);

function toExercise(name: string, item: Item, goal: Day["goal"], notesUnit: WeightUnit): RoutineExercise {
  const inKg = (weight: number | null | undefined) =>
    Math.min(toKg(weight ?? item.weight ?? 0, item.unit ?? notesUnit), MAX_WEIGHT_KG);
  const each = item.each?.slice(0, 20);
  const low = each ? Math.min(...each.map((set) => set.reps)) : item.low;
  const high = each ? Math.max(...each.map((set) => set.reps)) : item.high;

  let range: Pick<RoutineExercise, "repMin" | "repMax"> = goal ? { repMin: goal[0], repMax: goal[1] } : DEFAULT_REPS;
  if (low !== undefined && high !== undefined) {
    range = { repMin: low, repMax: high };
    if (goal && low === high) {
      //already past the goal keeps its own reps
      range = high > goal[1] ? { repMin: Math.max(1, high - 2), repMax: high } : { repMin: Math.min(low, goal[0]), repMax: goal[1] };
    }
  }
  const repMin = clamp(range.repMin!, 100);
  const repMax = clamp(range.repMax!, 100);
  const targetSets = clamp(each?.length ?? item.sets ?? 2, 20);
  const first = clamp(low ?? repMin, 100);
  const start: OneSet[] = each
    ? each.map((set) => ({ weightKg: inKg(set.weight), reps: clamp(set.reps, 100) }))
    : Array.from({ length: targetSets }, () => ({ weightKg: inKg(null), reps: first }));

  const isPlain = start.every((set) => set.weightKg === 0 && set.reps === repMin);
  return { name, targetSets, repMin, repMax, ...(isPlain ? {} : { start }) };
}

export function readNotes(
  text: string,
  { known, unit, newId }: { known: string[]; unit: WeightUnit; newId: () => string }
): NotesResult {
  const { find, nameFor } = nameFinder(known);
  const skipped: string[] = [];
  //nobody's exercise is this long, and matching it could freeze a phone
  const short = text.slice(0, MAX_NOTES).split(/\r\n?|\n/).map((line) => {
    if (line.length <= MAX_LINE) return line;
    skipped.push(`${line.slice(0, 80)}...`);
    return "";
  });
  const lines = flattenTables(short).map(clean);
  const all = lines.join("\n");
  //12/25 can only be month first
  const monthFirst = [...all.matchAll(/\b(\d{1,2})\/(\d{1,2})\b/g)].some(([, a, b]) => +a <= 12 && +b > 12 && +b <= 31);
  //numbers with no unit are in whatever the notes use, or the person's setting
  const count = (pattern: RegExp) => all.match(pattern)?.length ?? 0;
  const [kg, lb] = [count(/\dkgs?\b|\bkgs?\b/gi), count(/\d\s*(lbs?|pounds?)\b/gi)];
  const notesUnit: WeightUnit = kg === lb ? unit : kg > lb ? "kg" : "lb";

  const days: Day[] = [];
  const check: string[] = [];
  let waiting = null as string | null; //a name whose sets are on the next lines
  let open = null as Item | null;

  const startDay = (line: string) => {
    days.push({ ...readHeading(line, monthFirst), goal: null, notes: [], items: [] });
    open = waiting = null;
  };
  const today = () => {
    if (!days.length) days.push({ name: "", weekdays: [], date: null, goal: null, notes: [], items: [] });
    return days[days.length - 1];
  };
  const add = (written: string, numbers: Numbers | null) => {
    open = { unit: null, ...numbers, written };
    today().items.push(open);
    waiting = null;
  };
  //sets on their own line belong to the exercise above
  const addSets = (item: Item, more: Numbers) => {
    const asList = (n: Numbers) =>
      n.each ?? (n.low ? Array.from({ length: n.sets ?? 1 }, () => ({ weight: n.weight ?? null, reps: n.low! })) : []);
    if (item.low === undefined && !item.each) Object.assign(item, { ...more, weight: more.weight ?? item.weight, written: item.written });
    else if (more.low === undefined && !more.each) item.weight ??= more.weight;
    else item.each = [...asList(item), ...asList(more)];
    item.unit ??= more.unit;
  };

  const isSets = (line: string | undefined) => {
    if (!line) return false;
    const { name, numbers } = readNumbers(withoutBullet(line));
    return !name && numbers !== null;
  };
  const isExercise = (line: string | undefined) => {
    if (!line) return false;
    const { name, numbers } = readNumbers(withoutBullet(line));
    return Boolean(name) && (numbers !== null || find(name) !== undefined);
  };

  lines.forEach((line, index) => {
    if (!line || /^[-_=*~.\s|]+$/.test(line)) return;
    const bulleted = withoutBullet(line) !== line;
    const plain = withoutBullet(line);
    const next = lines.slice(index + 1).find(Boolean);
    const marked = /^#{1,6}\s|_{3,}|^\*\*.*\*\*:?$|={3,}/.test(line);
    const heading = readHeading(line, monthFirst);
    const words = heading.name.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    const isDay =
      words.every((word) => DAY_WORDS.has(word) || /^\d$/.test(word)) || heading.weekdays.length > 0 && heading.name.length < 31 && !/\d\s*x\s*\d/i.test(line);

    //notes about the day
    const goal = plain.match(/(?:aim|goal|target|work|rep range|reps?)\b[^\d]*(\d+)(?:-(\d+))?/i) ?? plain.match(/^(\d+)-(\d+)\s*reps?\b/i);
    const isNote = /^(notes?|nb|reminder|tip|goal|target|rep range)\b\s*[:=-]?/i.test(plain) || /^aim\b/i.test(plain);
    if (days.length && goal && !/\d\s*x\s*\d/i.test(plain) && (isNote || /^\d+-\d+\s*reps?\b/i.test(plain))) {
      const top = +(goal[2] ?? goal[1]);
      if (top >= 1 && top <= 50) {
        today().goal = [goal[2] ? +goal[1] : Math.max(1, top - (top > 8 ? 4 : 2)), top];
        return;
      }
    }
    if (isNote) {
      const note = plain.replace(/^notes?\s*[:=-]?\s*/i, "");
      if (days.length && note) today().notes.push(note);
      return;
    }

    if (isSets(line) && !marked && (waiting || open)) {
      if (waiting) add(waiting, null);
      addSets(open!, readNumbers(plain).numbers!);
      return;
    }

    //"Push: bench 3x8, dips 3x10"
    const inline = plain.match(/^([^:\d]{2,40}|day\s*\w+[^:]*):\s*(\S.*)$/i);
    let body = plain;
    if (inline && !find(inline[1]) && /[a-z]/i.test(readNumbers(inline[2]).name) && !readNumbers(inline[1]).numbers) {
      startDay(inline[1]);
      body = inline[2];
    } else if (marked || (isDay && !isSets(line))) {
      const last = days[days.length - 1];
      //a date under the day's name, or "Monday" with "Push" on the next line
      if (last && !last.items.length && !waiting && !lines[index - 1]?.startsWith("#") && lines[index - 1] && (!heading.name || heading.date || /day$/i.test(last.name))) {
        last.date ??= heading.date;
        last.weekdays.push(...heading.weekdays.filter((d) => !last.weekdays.includes(d)));
        if (heading.name && heading.weekdays.length === 0) last.name = heading.name;
        return;
      }
      return startDay(line);
    }

    //several exercises on one line
    const parts = body.split(/\s*[,;]\s*(?=[a-z])|\s+[/+]\s+(?=[a-z])/i).filter(Boolean);
    const read = parts.map((part) => ({ part, ...readNumbers(part) }));
    if (parts.length > 1 && (body !== plain || read.filter((r) => r.name && r.numbers).length > 1)) {
      for (const { name, numbers } of read) if (name) add(name, numbers);
      return;
    }

    const { name, numbers } = readNumbers(body);
    if (name && PROSE.test(plain) && !find(name)) return void skipped.push(line);
    if (name && numbers && name.length <= 60 && name.split(" ").length <= 9) return add(name, numbers);
    if (name && isSets(next)) {
      waiting = name;
      return;
    }
    const known = name && find(name);
    if (known) return add(name, null);
    const startsBlock = index === 0 || !lines[index - 1];
    const isShort = name.length <= 40 && name.split(" ").length <= 5 && !/[.!?]$/.test(line);
    if (name && isShort && !bulleted && startsBlock && lines[index + 1] && isExercise(next)) return startDay(line);
    //Strong and Hevy put a title first, then the date
    if (name && isShort && !days.length && lines[index + 1] && readDate(lines[index + 1], monthFirst).date) return startDay(line);
    if (name && isShort && days.length && (bulleted || !/:$/.test(line)) && (bulleted || lines[index - 1])) {
      check.push(`${name} had no sets or reps`);
      return add(name, null);
    }
    skipped.push(line);
  });

  const renamed = new Map<string, string>();
  const latest = keepLatest(days.filter((day) => day.items.length), nameFor, check);
  const usedNames = new Set<string>();
  const result = latest.slice(0, 14).map((day, index): RoutineDay => {
    const base = day.name || `Day ${index + 1}`;
    let name = base;
    for (let n = 2; usedNames.has(name.toLowerCase()); n++) name = `${base.slice(0, 25)} (${n})`;
    usedNames.add(name.toLowerCase());

    const byName = new Map<string, { name: string; item: Item }>();
    for (const item of day.items) {
      let full = nameFor(item.written).slice(0, 60);
      const same = byName.get(full.toLowerCase());
      if (same && same.item.written.toLowerCase() === item.written.toLowerCase()) {
        addSets(same.item, item);
        continue;
      }
      //two different things can't share a name
      if (same) full = item.written.slice(0, 60);
      if (byName.has(full.toLowerCase())) continue;
      byName.set(full.toLowerCase(), { name: full, item: { ...item } });
      if (full.toLowerCase() !== item.written.toLowerCase()) renamed.set(item.written, full);
      if (item.unsure) check.push(`${full} ${item.unsure}`);
    }
    if (byName.size > 30) check.push(`${name} had more than 30 exercises, so we kept the first 30`);

    return {
      ...emptyDay(newId(), name),
      weekdays: day.weekdays,
      note: day.notes.join(" ").slice(0, 200),
      exercises: [...byName.values()]
        .slice(0, 30)
        .map((entry) => toExercise(entry.name, entry.item, day.goal, notesUnit)),
    };
  });
  if (latest.length > 14) check.push("There were more than 14 days, so we kept the first 14");

  return {
    days: result,
    renamed: [...renamed].map(([from, to]) => ({ from, to })),
    check: [...new Set(check)],
    skipped,
  };
}
