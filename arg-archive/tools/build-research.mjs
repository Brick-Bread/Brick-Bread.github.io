import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const catalog = JSON.parse(fs.readFileSync(path.join(root, "data/catalog.json"), "utf8"));
const audit = fs.readFileSync(path.join(root, "data/audit.jsonl"), "utf8").trim().split("\n").filter(Boolean).map(JSON.parse);
const normalize = value => value.toLowerCase().replace(/[^a-z0-9-]/g, "");

const sources = {
  archive: { title: "Local HTTP archive", url: "data/audit.jsonl", type: "primary capture" },
  guide: { title: "310+ Codes & Best Secrets", url: "https://piximfix.com/this-is-not-a-website-dot-com/", type: "community guide" },
  reddit_inventory: { title: "Every password found so far", url: "https://www.reddit.com/r/gravityfalls/comments/1eobrbn", type: "subreddit discovery thread" },
  reddit_codes: { title: "Every code so far", url: "https://www.reddit.com/r/gravityfalls/comments/1eoe683", type: "subreddit discovery thread" },
  reddit_decoder: { title: "Full Decoder for The Book of Bill", url: "https://www.reddit.com/r/gravityfalls/comments/1eh6n1p/full_decoder_for_the_book_of_bill/", type: "subreddit decoding thread" },
  reddit_repeat: { title: "Codes and repeat-input discoveries", url: "https://www.reddit.com/r/gravityfalls/comments/1eopnip", type: "subreddit discovery thread" },
  wiki: { title: "This Is Not A Website Dot Com", url: "https://gravityfalls.fandom.com/wiki/This_Is_Not_A_Website_Dot_Com", type: "community wiki" },
  original: { title: "This Is Not A Website Dot Com", url: "https://thisisnotawebsitedotcom.com/", type: "original experience" }
};

// Community descriptions are claims from the linked guide, not substitutes for the local capture.
// Several rows intentionally list aliases so every spelling in the catalog receives a dossier.
const guideRows = String.raw`
29121239168518|Riddle answer: Bill's government file number; advances the long-form question chain.|Riddle chain|5
333sundapplelanecozycreekil6071494611|Riddle answer: the address where Tri-Angels come from; advances the chain.|Riddle chain|5
3466554|Riddle answer: Thurburt's number; advances the chain.|Riddle chain|5
abuelita|Opens a vacuum-cleaner video, a joke tied to Soos's grandmother.|Character reference|2
adastraperaspera|Shows a personal note associated with Ford and sailing through hardship.|Book / character lore|3
alex,alexanderroberthirsch,alexhirsch,hirsch|Shows the creator-themed flannel response.|Creator reference|2
algebra,geometry,greece,greek,math,plato,pythagorus,shape,shapes,trigonometry|Opens the same illustrated material about ancient geometry and mathematical history.|Lore article / identical response family|3
analoghorror,horror,creepypasta,urbanlegend,urbanlegends|Shows an in-universe horror or urban-legend document.|In-universe document|3
arat,rat|Riddle answer that asks for Thurburt's number.|Riddle chain|5
axolotl|Shows an Axolotl-themed response connected to Bill's wider mythology.|Series lore|3
baaaa,saybaaaa|Shows Bill as a sheep and invites an extended stare/interaction.|Interactive gag|3
babba,discogirl|Plays the Disco Girl audio clip from the series.|Series song|2
baby,babybill,daddy,lalala,lalalalala,mommy|Shows the Baby Bill response or a close pregnancy-scan variant.|Character lore|3
bill,billcipher,cipher,llib,rehpic|Redirects to triangle-related material as a joke about Bill's shape.|Character joke|1
blacksheep|Shows an interactive barber-pole/sheep puzzle response.|Interactive artifact|3
blanchin,blanching,amiblanchin|Redirects to a vegetable-blanching tutorial, answering a running joke literally.|Series joke|1
blendin,blendinblandin,blendinblenjaminblandin,justblendin|Shows a Time Agent notice or photograph about Blendin.|Character lore|3
blindeye|Shows an eye-test artifact containing symbols that fans decoded.|Cipher artifact|4
booberry|Shows a question-mark composition and Bill candle imagery.|Visual lore artifact|3
bookofbill,thebookofbill|Gives the joke instruction to hide the book during the Pledge of Allegiance.|Book reference|1
boyfriend,imlonely,imsingle,isbillsingle,lonely,love,marryme,marrymebill,romance,soulmate,truelove,whoismysoulmate|Opens the shared romance/loneliness response family.|Identical response family|2
breakup,divorce|Shows the same dark breakup/divorce response.|Identical response family|2
burnedinside|Plays a dark internal-damage themed video.|Lore video|3
burnside|Shows a mysterious burn-related image.|Visual artifact|2
byegold|Shows a gold/farewell themed response.|Series reference|2
caesaratbashandvigenere,caesaratbashvigenere,multilevelmark|Answers the Bill's-lawyer question and advances the riddle chain.|Riddle chain|5
card,mycard|Returns one of multiple candy-wrapper/card images; repeated requests can yield different complete files.|Randomized response|3
caryn|Shows a character portrait and personal note.|Character lore|3
ciphertology,riddle|Begins or tees up the site's multi-question riddle game.|Riddle chain|5
clone,paperjam,paperjamdipper,tyrone|Shows the distorted Dipper clone/Paper Jam artifact.|Series episode reference|3
conspiracy|Plays a conspiracy explanation video.|Lore video|3
craycray,craz,xyler|Shows Dream Boys / exaggerated reaction material.|Series reference|2
crypto,doge,nft|Uses the site's shared rejected-input/poison-gas response.|Identical response family|1
cryptogramcodex|Downloads a cipher kit with fonts and rune resources used to decode other clues.|Decoder resource|4
cursed|Shows a substantial conspiracy poster/document about curses.|In-universe document|4
cursewittebane|Shows a Ouija-board crossover image.|Crossover reference|2
death|Returns Bill's short definition of death.|Direct text response|1
deerteeth|Returns the show's deer-teeth joke.|Series quote|1
destructionisaformofcreation|Shows a philosophical Bill image/quote.|Bill philosophy|2
dionarap|Starts a reversed-word clue trail that leads to STOD EHT TCENNOC.|Puzzle chain|5
dipper|Shows Dipper's pine-tree note; community testing reports that repeated entries progressively darken it.|Repeat-dependent interaction|4
dippyfresh|Opens a Dippy Fresh / Burger King Kids Club reference.|Series episode reference|2
disney,disneyland,epcot,mickey,mickeymouse,waltdisney|Shows the censored Rat.gif/network joke response.|Network joke|2
dispensemytreat|Finishes the riddle path by downloading an exclusive wallpaper pack.|Riddle reward|5
dorito,nacho,chip|Plays a Bill-as-chip jumpscare.|Jumpscare media|2
duchessapproves,theduchessapproves|Shows the Duchess approval response.|Series reference|2
ducktective|Shows an in-universe Ducktective advertisement.|Show-within-show artifact|3
easteregg|Returns the meta joke that Easter eggs sound like a conspiracy.|Meta joke|1
emmalinebutternubbins,butternubbins|Final riddle answer, prompting the player to dispense the treat.|Riddle chain|5
euclid,scalene,scrimbles|Returns the shared “life form not found” response.|Dimensional lore|3
euclydia|Returns “dimension not found,” referring to Bill's home dimension.|Core dimensional lore|4
evenhisliesarelies|Opens a therapy-session transcript about Bill.|Character lore document|4
familymatters|Shows an emotional family-themed response.|Character lore|3
fbi,cia,nsa|Shows the shared government-agency parody file.|Identical document family|3
fiddleford,fiddlefordhadronmcgucket,fiddlefordmcgucket,mcgucket,oldmanmcgucket|Redirects to Cotton Eye Joe as a McGucket joke.|Character joke / external media|1
filbrick|Shows information about Stan and Ford's father.|Character backstory|3
fixinit1|Opens a Fixing It with Soos compilation, a later-discovered input.|Post-launch discovery|2
ford,sixer,stanford,stanfordpines|Shows Ford's donor/medical material concerning his six fingers.|Character lore artifact|3
fordtramarine|Returns a Ford-themed colour-swatch pun.|Wordplay|1
forgetthepast|Plays memory-themed audio paired with a colour cipher.|Cipher / audio artifact|4
frilliam,god,helpme,doesgodexist,faceofgod,isgodreal,isreligionreal,issatanreal,isthedevilreal,revealgod,revealgodtome,saveme,showmegod,showmethefaceofgod,whatdoesgodlooklike,whatisgod,whichreligionisright,whoisgod,whoistheonetruegod,whoshouldiprayto,whoshouldiworship|Plays the shared Axolotl/statue video used for spiritual questions and pleas for help.|Identical media family|3
gametheory,matpat,thatsjusta,theory,helpusmatpat,helpmematpat,showmematpat,savemematpat|Plays the MatPat/conspiracy-board tribute video.|Community / creator tribute|3
gideon|Has at least two genuine complete response variants: a bolo-tie result and a Gideon audio/HTML scene.|Randomized response|4
giffany|Initially rejects the input; community testing reports that repeated entries eventually trigger a download.|Repeat-dependent interaction|4
glassshardbeach|Shows imagery connected to Stan's hometown.|Character backstory|3
globnar|References the time-travel tournament.|Series episode reference|2
goodnightsally|Shows the Goodnight Sally shirt image.|Series reference|2
gravityfalls|Returns the joke “Never heard of it.”|Meta joke|1
grebleyhemberdreck|Riddle answer that asks what is on Bill's flag.|Riddle chain|5
grunklestan,stan,stanley,stanleypines,stanpines|Redirects to brass knuckles; community reports a different response after repeated submissions.|Repeat-dependent character input|3
gun,thegun|Returns the “oh yes...” series phrase.|Series quote|1
gyatt,rizz,skibidi,fortnite,elon|Uses the same poison-gas/rejected-input response as several joke terms.|Identical response family|1
haroldsramblings|Riddle answer that advances to the clown-repellant question.|Riddle chain|5
hectoring|Shows a record/video with audio containing hidden material.|Hidden audio artifact|4
heynerd|Plays a Bill Cipher audio taunt.|Audio message|2
history|Shows material about triangles and geometry through history.|Lore article|3
hologram,theuniverse,universe|Shows the shared hologram response.|Identical response family|2
hotxolotl|Shows a spicy Axolotl wordplay variant.|Wordplay|1
howdoidie,howwillidie,tellmehowidie,whendoidie,whenwillidie|Returns a dark joke/non-answer about the player's death.|Direct response|1
imstillonyourmind,onyourmind|Plays the Stan O' War video with Stan laughing.|Character video|3
irregular|Shows mugshots of a triangle from multiple angles.|Bill lore artifact|3
isee,theyllallsee,theyllsee,youllsee|Shows the shared ominous threat/glowing-eye response.|Identical response family|2
ishellreal,isthereanafterlife,whathappensafteridie,whathappensafterwedie,whathappensafteryoudie,whathappenswhenwedie,whathappenswhenyoudie|Returns a dark philosophical response about death or the afterlife.|Bill philosophy|2
journal1,journal2,journal3|Returns one of the three journal wordplay responses.|Series prop reference|1
justfitin|Plays a board-game video connected to fitting in.|Series reference video|2
kingsofnewjersey|References Stan's New Jersey history and schemes.|Character backstory|3
kook|Shows conspiracy text with flickering visual treatment.|Interactive lore text|3
kubrick|Plays a Stanley Kubrick film-reference video.|Pop-culture reference|2
liarlyre,lyreliar|Riddle answer that asks for the twentieth tonic ingredient.|Riddle chain|5
lies|Shows the Game of Lies board-game artifact and Bill's objective-reality commentary.|Lore artifact|3
life|Returns a short loading/death joke.|Direct text response|1
lisreal2401|Opens a Super Mario 64/Nintendo easter egg.|Gaming reference|1
llibrehpic|Uses Bill Cipher's reversed name for a distorted response.|Reversed-name secret|2
loveyabro|Shows a substantial brotherly Pines-twins story/artifact.|Character lore|4
mabel|Adds Mabel-style stickers with repeated use.|Repeat-friendly interaction|3
mason|Shows a handwritten note that points toward the Cryptogram Codex.|Puzzle lead|4
meow,meowwow|Shows the shared cat-themed response.|Silly response|1
monster|Shows an entry from the Gravity Falls bestiary.|In-universe document|3
morality|Starts an interactive morality guessing game.|Interactive game|4
mountaindont|First answer in the long riddle chain; asks for a medieval homonym.|Riddle chain|5
mystery|Shows a glowing question-mark response.|Series symbol|2
mysteryshack|Searches for Confusion Hill, the real-world roadside attraction associated with the Shack's inspiration.|Real-world reference|2
naitsuaf|“Faustian” reversed; opens the Soul Contract and can change later site state after signing.|Core interactive lore|5
no|Ends the riddle game with “YOUR LOSS.”|Riddle branch|3
notaphase|Shows an angsty/teen-themed Bill response.|Pop-culture joke|1
nothing|Returns a void/existential response.|Direct response|1
occurremusiterum|Uses the Latin “we shall meet again” with ominous imagery.|Encoded/language lore|3
ohyestheyboth|Returns the “reached for” continuation.|Series quote|1
oneeyedking|Plays hypnotic media whose Morse audio decodes to NAITSUAF, the Soul Contract input.|Hidden-audio puzzle|5
oroborous|Shows an ouroboros/serpent animation.|Mythology reference|3
owltrowel|Shows an article about ancient owl carvings.|Lore article|3
pacifica|Shows a personal note from Pacifica.|Character lore|3
paperisbookskin|Provides disturbing Bill material; community posts also connect this clue family to downloadable layered files.|Download / lore clue|4
peak|Opens a later-added surprise response.|Post-launch discovery|2
pinata|Plays a party/piñata themed video.|Media response|2
pines|Returns the “good family tree” line.|Family reference|1
platinumpaz|Opens a long Pacifica story with a cipher at its end.|Story / cipher artifact|4
portal|Returns a portal.exe message inviting the player to build one.|Series lore|2
question|Turns the question back on the player.|Direct response|1
r34lity|Reveals a set of Polaroids; fans report deriving this input from another decoded file.|Cross-file discovery|4
reality|Returns Bill's signature “reality is an illusion” idea.|Series quote|1
robbie|Shows an in-universe instant-message/text thread.|Character lore artifact|3
rubberhose|Plays old-animation-style audio/media.|Animation reference|2
scary,spookemups,spooks,spooky|Shows the shared Spookemups horror response.|Identical response family|3
scientology|Returns a satirical response.|Cultural joke|1
season1,seasonone|Returns the Antigravity Falls / season-minus-one joke.|Meta series joke|2
season2,seasontwo|Returns a Season 2 meta response.|Meta series joke|1
season3,seasonthree|Taunts the player about a nonexistent third season.|Meta series joke|1
seveneyes|Contains encoded/whispered material that decoders connect to R34LITY.|Cross-file cipher clue|4
severaltimes,sevraltimes|References the Sev'ral Timez boy band.|Series reference|1
shaveyourgrandma|Shows the series joke response.|Series quote|1
skeleton,theskeletonwiththesword|Returns the ominous skeleton-with-a-sword line.|Series reference|2
something|Returns a deliberately unhelpful mystery phrase.|Direct response|1
soos|Shows a heartfelt, substantial note from Soos.|Character lore|3
sorry|Shows an emotional character image.|Character moment|2
stodehttcennoc|“Connect the dots” backwards; continues DIONARAP and reveals Ciphertology/Silas material.|Puzzle chain|5
suckitmerlin|Shows Bill's boast aimed at Merlin.|Bill quote|2
tadstrange|Plays an intentionally normal bread-cutting video.|Character joke|2
tantrum|Shows an in-universe warning poster.|Lore artifact|3
theory|Shows the MatPat conspiracy-board tribute.|Creator tribute|3
theraprism|Shows a warning sign with encrypted text decoded by fans as “THE OLD ONE.”|Cipher artifact|4
tinselsnake|Riddle answer that asks for an editing-software option.|Riddle chain|5
titansblood|Returns an Owl House crossover password prompt.|Crossover reference|2
tjeckleburg|Opens a Great Gatsby literary easter egg.|Literary reference|2
tobydetermined|Opens a restraining-order search result joke.|Character joke|1
torturementally|Riddle answer that asks for an unpronounceable wizard.|Riddle chain|5
touristtrap|Shows a Gravity Falls caves/tourist-trap poster.|In-universe artifact|3
triangle|Shows triangle/Bill imagery.|Character symbol|2
unionmade|Riddle answer that asks for Bill's government file number.|Riddle chain|5
unreality|Shows a distorted counterpart to the reality response.|Lore variant|2
valliscineris|Plays Baby Bill lore media with repeated “why did you do it?” audio.|Core Bill lore|4
viciousspiral|Shows a spiral-themed lore response.|Visual lore|3
virus|Shows a fake computer-virus scare/document.|Interactive tech gag|3
waddles|Redirects to a pig adoption site as a Waddles joke.|Character joke|1
weird|Plays a Weird Al video.|Celebrity / series reference|2
weirdmageddon|Shows an in-universe Gossiper article about the apocalypse.|Event lore document|3
wellwellwellbeing|Shows Bill's therapy/patient file; community reports additional panels after repeated entries.|Repeat-dependent lore|4
wendy|Shows a handwritten letter from Wendy.|Character lore|3
whoareyou|Turns the identity question back on the player.|Direct response|1
xgqrthx|Riddle answer that asks where Tri-Angels come from.|Riddle chain|5
yes|Accepts the riddle invitation and asks for McGucket's favourite soda.|Riddle chain|5
youcantkillanidea|Shows a pamphlet containing the Caesar/Atbash/Vigenère answer used in the riddle.|Cipher / riddle clue|5
youreinsane|Returns Bill's compliment-style response.|Direct response|1
`;

const guide = new Map();
for (const line of guideRows.trim().split("\n")) {
  const [aliases, description, origin, depth] = line.split("|");
  for (const alias of aliases.split(",")) guide.set(normalize(alias), { description, origin, depth: Number(depth) });
}

const repeat = {
  card: { mode: "randomized", note: "The three archived requests contain two distinct complete PNG bodies; attempt 3 repeats attempt 1." },
  mycard: { mode: "randomized", note: "The three archived requests contain two distinct complete PNG bodies; attempt 3 repeats attempt 1." },
  gideon: { mode: "randomized", note: "The three archived requests contain two distinct complete HTML bodies; the third attempt changes response." },
  dipper: { mode: "repeat required", note: "Community testing reports progressive darkening on repeated entries. The stateless HTTP audit cannot reproduce browser-session progression." },
  giffany: { mode: "repeat required", note: "Community testing reports a download only after repeated entries. The catalog records the initial antiviral response." },
  wellwellwellbeing: { mode: "repeat required", note: "Community testing reports multiple patient-file panels on repeated entries." },
  stan: { mode: "repeat recommended", note: "Community testing reports a special response after repeatedly submitting Stan/Stanley." },
  stanley: { mode: "repeat recommended", note: "Community testing reports a special response after repeatedly submitting Stan/Stanley." },
  stanleypines: { mode: "repeat recommended", note: "Community testing reports a special response after repeatedly submitting Stan/Stanley." },
  mabel: { mode: "repeat friendly", note: "Repeated entries add more stickers rather than revealing a separate HTTP body." }
};

const redditFindings = {
  gideon: [{ text: "A subreddit tester received Gideon's whispered audio first and a bolo-tie result after refreshing; the local audit independently preserves two complete HTML variants.", source: "reddit_codes", status: "corroborated" }],
  cryptogramcodex: [{ text: "Subreddit contributors identified the download as a ZIP of cipher fonts used to decode other site material.", source: "reddit_inventory", status: "community" }],
  platinumpaz: [{ text: "Readers describe a Pacifica deal/story and note a cipher at the bottom of the page.", source: "reddit_inventory", status: "community" }],
  imstillonyourmind: [{ text: "Subreddit testers identify the response as a video of Stan on his boat.", source: "reddit_inventory", status: "community" }],
  onyourmind: [{ text: "Subreddit testers identify the response as a video of Stan on his boat.", source: "reddit_inventory", status: "community" }],
  seveneyes: [{ text: "A finder reported deriving SEVENEYES and R34LITY from codes decoded in other site files.", source: "reddit_codes", status: "community" }],
  r34lity: [{ text: "A finder reported deriving SEVENEYES and R34LITY from codes decoded in other site files.", source: "reddit_codes", status: "community" }],
  oneeyedking: [{ text: "Fans report decoding the response's Morse audio to NAITSUAF, connecting it directly to the Soul Contract.", source: "reddit_inventory", status: "community" }],
  naitsuaf: [{ text: "Subreddit testing documents the signed contract changing the candle flame to blue and affecting persistent site state.", source: "reddit_codes", status: "community" }],
  paperisbookskin: [{ text: "Subreddit threads connect this clue family with downloadable layered/PSD material that preserves otherwise hidden content.", source: "reddit_repeat", status: "community" }],
  dorito: [{ text: "The community consistently flags this as a jumpscare rather than an ordinary video response.", source: "reddit_inventory", status: "community" }],
  nacho: [{ text: "The community consistently flags this as a jumpscare rather than an ordinary video response.", source: "reddit_inventory", status: "community" }],
  giffany: [{ text: "Community inventories report that the useful download appears only after multiple submissions.", source: "reddit_inventory", status: "community" }],
  wellwellwellbeing: [{ text: "Community testing reports that repeated activation reveals additional material beyond the first patient-file panel.", source: "reddit_repeat", status: "community" }],
  dipper: [{ text: "Community guides report that each repeated entry darkens Dipper's note until the hidden writing is legible.", source: "guide", status: "community" }],
  forgetthepast: [{ text: "Decoder work treats the response as more than audio: its colour material is part of a cipher trail.", source: "reddit_decoder", status: "community" }],
  blindeye: [{ text: "Decoder work applies the site's symbol alphabets to the eye-test artifact rather than reading it as decoration.", source: "reddit_decoder", status: "community" }],
  theraprism: [{ text: "Community decoding reads the warning's encrypted line as “THE OLD ONE.”", source: "guide", status: "community" }]
};

const archivedArtifacts = {
  gideon: [{
    path: "responses/gideon/GIDEON.mp3",
    content_type: "audio/mpeg",
    label: "Intermittent GIDEON audio response",
    description: "Variant A's preserved HTML embeds this original 25.52-second MP3. The payload is now archived locally instead of depending on the source host.",
    source_url: "https://files.thisisnotawebsitedotcom.com/HR6FvdB6HZrNnL7Z/GIDEON.mp3",
    featured: true
  }]
};

const auditByCode = new Map();
for (const record of audit) {
  if (!auditByCode.has(record.code)) auditByCode.set(record.code, []);
  auditByCode.get(record.code).push(record);
}

const labels = { 1: "surface", 2: "artifact", 3: "thread", 4: "deep file", 5: "core labyrinth" };
const entries = {};
for (const [code, data] of Object.entries(catalog)) {
  const records = auditByCode.get(code) || [];
  const meta = guide.get(code);
  const contents = data.contents || [];
  const text = contents.find(item => item.text)?.text?.replace(/<br\s*\/?>/gi, " ").replace(/;/g, " · ");
  const link = contents.find(item => item.link)?.link;
  const types = [...new Set(contents.map(item => item.contentType).filter(Boolean))];
  const complete = records.filter(item => item.body_complete);
  const completeHashes = [...new Set(complete.map(item => item.body_sha256).filter(Boolean))];
  const fragments = records.filter(item => !item.body_complete);
  let depth = meta?.depth || (types.some(type => /^video|^audio|^image/.test(type)) ? 2 : records.length ? 3 : 1);
  if (completeHashes.length > 1) depth = Math.max(depth, 3);
  if (repeat[code]) depth = Math.max(depth, repeat[code].mode.includes("required") ? 4 : 3);
  const localSummary = text ? `The catalog's classified response reads: ${text}` : link ? `The catalog redirects to ${link}.` : records.length ? `The archive preserves ${records.length} HTTP attempts for a ${types.join(" / ") || "response"} payload.` : "The catalog records this input, but the local investigation has no raw HTTP body for it.";
  const artifacts = (archivedArtifacts[code] || []).map(artifact => {
    const diskPath = path.join(root, "data", artifact.path);
    const bytes = fs.statSync(diskPath).size;
    const sha256 = createHash("sha256").update(fs.readFileSync(diskPath)).digest("hex");
    return { ...artifact, bytes, sha256 };
  });
  const findings = [
    { text: localSummary, source: "archive", status: records.length ? "verified" : "catalogued" },
    ...artifacts.map(artifact => ({ text: artifact.description, source: "archive", status: "verified" })),
    ...(meta ? [{ text: meta.description, source: "guide", status: "community" }] : []),
    ...(redditFindings[code] || [])
  ];
  const rationale = depth === 5 ? "It is a required link, clue, or reward in a multi-stage puzzle path."
    : depth === 4 ? "It combines hidden, repeat-dependent, downloadable, decoded, or major lore material."
    : depth === 3 ? "It contains an interactive or substantial in-universe artifact beyond a one-line response."
    : depth === 2 ? "It reveals a self-contained media artifact, character reference, or visual joke."
    : "It resolves as a direct joke, quote, or redirect with no documented follow-on step.";
  entries[code] = {
    code,
    summary: meta?.description || text || (link ? `Redirects to ${link}` : `Archived ${types.join(" / ") || "interactive"} response.`),
    origin: meta?.origin || "Local catalog discovery",
    depth: { score: depth, label: labels[depth], rationale },
    repeat: repeat[code] || { mode: completeHashes.length > 1 ? "variant observed" : "not documented", note: completeHashes.length > 1 ? `${completeHashes.length} distinct complete bodies were archived across ${records.length} attempts.` : "No repeat-dependent behavior is documented for this exact input." },
    evidence: { attempts: records.length, complete: complete.length, fragments: fragments.length, complete_variants: completeHashes.length },
    artifacts,
    findings,
    source_ids: [...new Set(findings.map(item => item.source))]
  };
}

const output = {
  generated_at: new Date().toISOString(),
  methodology: {
    statement: "Depth ranks discovery complexity, not subjective quality. Scores combine the preserved response, required interaction, cipher work, cross-code dependencies, and role in the main riddle or Soul Contract paths.",
    levels: Object.entries(labels).map(([score, label]) => ({ score: Number(score), label }))
  },
  sources,
  entries
};

fs.writeFileSync(path.join(root, "data/research.json"), `${JSON.stringify(output, null, 2)}\n`);
console.log(`Wrote ${Object.keys(entries).length} research dossiers.`);
