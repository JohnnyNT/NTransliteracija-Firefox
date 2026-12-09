// Word lists used to tell Serbian written in Latin script apart from English
// (and other foreign) text. All entries are lowercase.
//
// The lists are deliberately plain so they are easy to extend:
//   ENGLISH    common English words that are NOT also Serbian words
//   AMBIGUOUS  words that exist in both languages (more, most, list, to ...)
//   SERBIAN    common Serbian words that are NOT also English words
//   BRANDS     names whose letter-by-letter transliteration would be wrong

const words = (text) => text.split(/\s+/).filter(Boolean);

export const AMBIGUOUS = new Set(words(`
  a i to on do no so go me sam sad pod pet set ten red bog dom put pop rob god
  dan tim par bar car pile more same time mine most list post top sat rat brat
  grad led ton sin pin bit kit hit fit nit pit sit lit zip tip trip strip split
  film plan program problem student radio auto video foto banana minus plus
  status virus bonus test sport start stop park front format metal signal model
  hotel motel panel radar motor monitor agent moment element argument
  instrument patent transport port standard mod period studio audio solo kilo
  tempo lava data meta sofa soda panda drama opera era formula saga gala ultra
  super master poster server printer laser poker broker tanker bunker filter
  partner star far sir but as oh ok ban fan van san one tone zone fine care
  love let save nine line male mile file rate date note mode side site police
  nice gene scene medicine marine magazine discipline plate debate minute
  institute nature figure procedure literature temperature role module lane
  grade parade brigade negative alternative motive human general original
  personal table market sale profile link admin premium login restart holding
  folder editor tag demo album trend bus ring gas pink lord bone glad pad bio
  distance farmer folk forum golf ideal junior senior limit log major map
  moral net novel planet pilot profit region urban drug lift spot festival
  terminal portal rival arsenal benefit info logo promo euro retro metro intro
  ego duo trio veto bravo japan brazil london paris berlin boston florida
  april internet laptop desktop tablet transfer hostel spa marketing parking
  monitoring hosting listing artist talent tender agenda propaganda panorama
  aroma diploma bend gest fond nos sud mark grant king blog paste island
  europe august
`));

export const ENGLISH = new Set(words(`
  an and are at be been being can cannot could did does doing done for from
  had has have having he her here hers herself him himself his if in into is
  it its itself my nor not of off or our ours out over she should some such
  than that the their them then there these they this those too under until
  up upon us was we were what when where which while who whom whose why will
  with would you your yours am

  about above across after again against ago ahead almost alone along already
  also although always among around aside away back because before behind
  below beside besides between beyond both each either else enough even ever
  every except first further hence however indeed inside instead just least
  less like likewise maybe meanwhile much must near neither never next none
  nothing often once only onto other otherwise outside perhaps quite rather
  since soon still though through thus together toward towards unless unlike
  via within without yet please thanks thank welcome hello hi hey sorry bye
  yes yeah okay sure

  accept access account act action active activity add added adding address
  adult advance advice age agency agree air alert alive allow amount analysis
  answer anyone anything apply area arm arrive art article articles ask asked
  asking assist attack attend audience author available average avoid award
  aware baby backup bad balance ball band bank base based basic basis beat
  beautiful beauty became become bed bedroom beer began begin begun behavior
  believe best better big bill bird black block blood blue board boat
  body book booking books border born boss bottom bought box boy brain branch
  brand bread break breakfast breaking bridge bright bring bringing british
  broad brother brought brown budget bug build building built burn business
  busy button buy call called came camera camp campaign cancel candidate
  capital captain capture card career careful carefully carry cart case cash
  cast cat catch category cause cell center central centre century certain
  chain chair challenge champion champions chance change channel chapter
  character charge chart chat cheap check checkout chief child children
  choice choose church cinema circle citizen city claim class clean clear
  click client climate clock close closed clothes cloud club coach coast code
  coffee cold collect collection college color colour column combine come
  comfort coming command comment comments commercial common community company
  compare competition complete complex computer concept concern condition
  conditions conference confidence confirm conflict connect connection
  consider contact contain content contents contest context continue contract
  contribute control conversation cook cookie cookies cooking cool copy
  copyright core corner corporate correct cost count counter country couple
  coupon course court cover crazy create creating creative credit crew crime
  crisis critical cross crowd cultural culture cup current currently custom
  customer cut cycle daily damage danger dangerous dark daughter day days
  dead deal dear death debit decade decide decision decline deep defense
  define degree delete deliver delivery demand democratic department depend
  describe design designer desk despite detail determine develop developer
  development device die diet difference different difficult digital dinner
  direct direction directly director dirty disclaimer disconnect discount
  discover discuss discussion disease district divide doctor document dog
  dollar domain door double doubt down download draft draw dream dress drink
  drive driver drop dry due during dust duty ear early earn earth easily
  east easy eat eating economic economy edge edit edition education effect
  effective efficient effort egg eight election electric eleven email
  emergency employee empty enable end enemy energy engine engineer english
  enjoy ensure enter entire entry environment environmental equal equipment
  error escape especially essential establish estate estimate european even
  evening event events everybody everyone everything evidence exact exactly
  example exchange exclusive exist exit expect expensive experience expert
  explain express extra extreme eye eyes face facility fact fail failure
  fair faith fake fall false familiar family famous faq fashion fast fat
  father fault favor favorite fear feature features federal fee feed
  feedback feel feeling feet fell fellow felt female few field fifty fight
  fill final finally finals finance financial find finding finger finish
  fire firm fish fitness five fix flag flat flight floor flow flower fly
  focus follow follower followers following food foot force foreign forest
  forever forget forgot form formal former forty forward found foundation
  founder four fourth frame free freedom french frequent fresh friday friend
  friends fruit fuel full fun function fund funny future gain gallery game
  games gaming gap garden gate gather gave gear generation get getting giant
  gift girl give given giving glass global goal goes going gold golden gone
  good got government grass gray great greek green grew grey ground
  group grow growth guard guess guest guide guilty gun guy habit hair half
  hall hand handle hands hang happen happy hard hardly hardware hat hate
  head headline health hear heard hearing heart heat heavy height held help
  helped helping hero hidden hide high highest highly history hold hole
  holiday home homepage honest honor hope horse hospital host hot hour hours
  house huge hundred hunt hurt husband ice idea identify identity ignore ill
  image images imagine impact implement import important impossible improve
  inch include income increase independent index indicate individual
  industry inform information initial inner input insight install instance
  instant insurance intend interest internal international interview
  introduce invest investment invite involve iron issue item items
  jacket job join joint joke journal journey joy judge juice jump justice
  keep keeping kept key keyboard kick kid kids kill kind kingdom kiss
  kitchen knee knew knife knock know knowledge lab label labor lack lady
  lake land language large last late later latest laugh launch law lawyer
  lay layer lead leader leading leaf league learn learning leave leaving
  left leg legal lesson letter level library license life lifestyle light
  likely limited lip listen listening little live lived living load loading
  loan local location lock logout long look looked looking loose lose loss
  lost lot loud lovely low lower lowest luck lucky lunch machine mad made
  magic mail main maintain majority make makeup making mall man manage
  management manager many march marriage married mass match material
  matter may meal mean meaning means measure meat media medical medium meet
  meeting member members memory men mental mention menu message met method
  middle might military milk million mind minor mirror miss mission mistake
  mix mobile modern monday money month monthly mood moon morning mother
  motion mountain mouse mouth move moved movement movie moving multiple
  museum music myself name narrow nation national native natural near
  nearly necessary neck need needed neighbor nervous network new newest
  news newsletter newspaper night nobody noise normal north nose notice now
  nuclear number nurse object obvious occur ocean offer offering office
  officer official offline oil old oldest online open opened opening operate
  operation opinion opportunity opposite option options orange order
  ordinary organic organization origin others outcome outfit outlet overall
  own owner pace pack package page pages paid pain paint pair palace paper
  parent parents part particular party pass passenger password past
  path patient pattern pause pay payment peace peak pen people per percent
  perfect perform performance permanent permission person phone photo
  photos phrase physical pick picture piece pipe pitch place plain plane
  plant plastic platform play player playing playlist pleasure plenty
  pocket podcast poem poet point policy political politics pool poor
  popular population position positive possible potential pound power
  practical practice prepare presence present president press pressure
  pretty prev prevent previous price pride primary prime prince principle
  print prior priority prison privacy private prize pro probably process
  produce product production products professional progress project promise
  promote proof proper property protect protection proud prove provide pub
  public pull purchase pure purple purpose push quality quarter queen
  question quick quickly quiet quiz quote race rain raise ran range rank
  rapid rare rather rating raw reach react read reader readers reading
  ready real reality realize really rear reason receive recent recently
  recipe recognize recommend record recover reduce refer reflect reform
  refuse regard regional register regular relate relation relationship
  relax release relevant relief religion religious rely remain remember
  remind remote remove rent repair repeat replace reply report represent
  republic reputation request require research reserve reserved reset
  resident resist resort resource respect respond response responsible rest
  restaurant result retail return reveal revenue review revolution reward
  rice rich ride right rights rise risk river road rock roll roof room root
  rope rough round route routine row royal rule run running rural rush
  russian safe safety said sail salary salt sample sand saturday saw say
  saying scale schedule school science scientist score screen sea search
  season seat second secret section sector secure security see seed seek
  seem seemed seen select self sell send sending sense sensitive sent
  sentence separate serbia serbian series serious serve service services
  session settings settle setup seven several severe shadow shake shall
  shape share sharp sheet shelf shell shift shine ship shipping shirt shock
  shoe shoes shoot shop shopping short shot shoulder shout show showing
  shut sick sight sign silence silent silver similar simple simply since
  sing singer single sister sitemap situation six size skill skin skip sky
  sleep slide slight slow slowly small smart smartphone smell smile smoke
  smooth snow social society soft software soil sold soldier solid solution
  solutions solve somebody someone something sometimes son song sort soul
  sound source south space spanish speak speaking special specific speech
  speed spend spending spent spirit spread spring square staff stage stand
  startup state statement states station stay steal steel step stick stock
  stone stood store stories storm story straight strange strategy stream
  streaming street strength stress stretch strike string strong structure
  study stuff stupid style subject submit subscribe subscriber subscribers
  success sudden suffer sugar suggest suit summer sun sunday supply support
  suppose surface surprise survey survive suspect sweet swim switch symbol
  system take taken taking talk talking tall target task taste tax tea
  teach teacher team tear teaser tech technical technique technology tell
  telling tend term terms terrible text theater theme themselves theory
  thick thin thing things think third thirty thought thousand threat three
  throw thursday ticket tie tight till tiny tips tire tired title today
  told tomorrow tonight took tool tooth topic total touch tough tour tower
  town toy track trade tradition traditional traffic trailer train training
  translate travel treat treatment tree trending trial trick tricks tried
  trouble truck true trust truth try trying tuesday turn turned turning
  tutorial twelve twenty twice two type typical ugly uncle understand union
  unique unit united universe university unknown unsubscribe unusual update
  updates upgrade upload upper use used useful user username users using
  usual usually vacation valid valley valuable value variety various vast
  vehicle version versus very victim view village violence virtual vision
  visit visitor visual voice volume vote wage wait waiting wake walk wall
  want wanted war warm warn wash waste watch water wave way weak wealth
  weapon wear weather web website wedding wednesday week weekend weekly
  weight well wellness went west western wet whatever wheel whether white
  whole wide wife wild win wind window wine wing winner winter wire wise
  wish woman women won wonder wonderful wood word words work worked worker
  working world worry worse worst worth write writer writing written wrong
  wrote yard year years yellow yesterday young yourself youth zero zoom

  america american africa african asia asian canada china chinese
  spain england britain france germany german italy italian japanese india
  indian australia australian mexico belgrade croatia croatian bosnia
  macedonia greece romania bulgaria austria poland ukraine russia kingdom
  rome moscow vienna january february june july september october
  november december
`));

export const SERBIAN = new Set(words(`
  u o s k je ja da se na su za od sa kao ali bi ne ili iz po smo ste bila
  bilo bili bile ovo sve svi sva samo kada kad gde kako li pri kod bez pre
  oko ta te ti mi vi oni ona ono mu ga im ih nas vas nam vam pa ni niti nego
  dok ako mada iako vrlo veoma treba ima nema nisam nisi nismo niste nisu
  bih bismo biste sebe sebi tu tamo ovde sada onda uvek nikad nikada kroz
  prema preko ispod iznad pored protiv tokom uz nad pred ka neko niko svako
  koliko toliko mnogo malo dobro veliki velika veliko novi nova novo nove
  novog prvi prva prvo drugi druga drugo godine godina godinu dana danas
  sutra jedan jedna jedno dva dve tri sto sedam osam devet deset hiljada
  vreme jer koji koja koje kojeg kojem kojim kojih nije biti ovaj taj ova
  ove ovi tako zato ipak ovako dakle zatim potom nakon posle radi puta deo
  dela ljudi deca dete svet zemlja voda ruka glava strana strane mesto
  stvar pitanje odgovor posao rekao rekla mogu mora zna znam ide idem imaju
  imam imamo bude budu vidi videti gleda kliknite pogledajte vise manje
  bolje dobar dobra mali mala stari stara srpski srpska srpske srpskog
  srbija srbije srbiji srbiju beograd beogradu beograda vesti kultura
  ekonomija politika zabava hronika zdravlje tehnologija nauka kontakt
  pretraga prijava odjava naslovna pocetna korisnik lozinka stranica sajt
  sajtu tekst slika slike komentar komentari podeli procitaj dalje nazad
  napred kraj cena cene kupi korpa ponuda akcija popust besplatno
  besplatna dostava moj moja moje tvoj njegov njen svoj svoje svoju
`));

// Brand and product names that would come out wrong if transliterated letter
// by letter (Facebook -> "Фацебоок"). Names that transliterate acceptably
// (Samsung -> Самсунг, Instagram -> Инстаграм) are intentionally not listed.
export const BRANDS = words(`
  facebook google apple microsoft gmail outlook office chrome mozilla
  coca cola nike oracle cisco booking mastercard discord steam adobe
  airbnb linkedin tiktok whatsapp youtube iphone ipad macbook android
  bluetooth unesco peugeot renault citroen porsche chevrolet volkswagen
  huawei xiaomi lenovo
`);

// Capitalised mixed-case abbreviations that are Serbian, not "camelCase"
// product names (BiH -> БиХ).
export const MIXED_CASE_SERBIAN = new Set(['BiH', 'KiM', 'SiCG', 'RSi', 'MoRS']);

// International unit symbols stay in Latin script when they follow a number
// ("5 km", "20 kg"), as Serbian orthography prescribes.
export const UNITS = new Set(words(`
  km m cm mm dm nm kg g mg t l ml dl cl hl h min ms kW kWh MW MWh GW W V kV
  mA mAh Ah Hz kHz MHz GHz kB KB MB GB TB kb Mb Gb px dB ha kcal cal J kJ
  Pa kPa hPa bar lm lx mol
`));
