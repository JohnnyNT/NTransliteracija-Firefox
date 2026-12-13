# Објава на addons.mozilla.org

Овде је све што треба за објаву додатка на Firefox-овом сајту за додатке, addons.mozilla.org (скраћено AMO): редослед корака и готови текстови за поља која се попуњавају.

Изглед сајта се повремено мења, па неко поље може да се зове мало другачије него овде.

## Шта је већ спремно

| Шта | Где је |
|---|---|
| Пакет за слање (zip) | `dist/ntransliteracija-firefox-<верзија>.zip`, прави га `npm run package` |
| Изворни кôд за прегледаче (zip) | `dist/ntransliteracija-firefox-<верзија>-izvorni-kod.zip`, прави га иста наредба |
| Иконица 128 × 128 | `store/slike/ikonica-128.png` (иста је и у пакету) |
| Слике екрана, 1280 × 800, на српском | `store/slike/sr/1.png` до `4.png` |
| Слике екрана, 1280 × 800, на енглеском | `store/slike/en/1.png` до `4.png` |
| Изјава о приватности | `PRIVATNOST.md`, и иста као веб-страна `store/privatnost.html` |

Сајт, вести и људи на сликама су измишљени, а текст на њима је пресловио сам додатак.

## Шта остаје власнику налога

1. Отвори налог на addons.mozilla.org. Бесплатан је.
2. Пошаљи оба zip фајла, попуни поља текстовима одоздо и пошаљи.
3. После слања додај слике екрана.

## Кораци

### 1. Налог

1. Отвори https://addons.mozilla.org/developers/ и пријави се Mozilla налогом (**Log in**), или га направи (**Register**).
2. Mozilla од аутора додатака тражи потврду у два корака (two-step authentication) на Mozilla налогу. Ако није укључена, сајт ће те упутити да је укључиш.
3. Регистрација се не плаћа.

### 2. Слање пакета

1. Кликни **Submit a New Add-on** (први пут пише **Submit Your First Add-on**).
2. На питање како ће се додатак делити изабери **On this site**, па **Continue**. Тако додатак добија своју страну на сајту и корисници га инсталирају једним кликом.
3. Кликни **Select a file** и изабери `ntransliteracija-firefox-<верзија>.zip`.
4. Сачекај проверу. Очекује се једно упозорење (warning), о Firefox-у за Android. Оно не смета: додатак је намењен Firefox-у на рачунару.
5. Код питања за које је платформе додатак, остави означен само **Firefox**, а **Firefox for Android** искључи. На телефону додатак не би радио, јер тамо нема менија на десни клик ни пречица на тастатури.
6. **Continue**.

### 3. Изворни кôд

Сајт пита да ли је кôд додатка прављен алатима (минификатори, алати који спајају фајлове и слично). Одговор је **Yes**: скрипте додатка саставља алат esbuild, без сажимања. Кликни **Browse** и изабери `ntransliteracija-firefox-<верзија>-izvorni-kod.zip`. У њему је фајл `BUILD.md` са упутством за прегледаче. Затим **Continue**.

### 4. Опис додатка (Describe Add-on)

Назив и кратак опис сајт чита из пакета, на оба језика:

- српски: „НТранслитерација - Из латинице у Ћирилицу“
- енглески: „NTransliteracija - Serbian Latin to Cyrillic“

| Поље | Шта уписати |
|---|---|
| Name | већ попуњено из пакета |
| Add-on URL | сајт га сам предложи; може да се скрати на `ntransliteracija` |
| Summary | већ попуњено из пакета |
| Description | текст из одељка „Опис“ одоздо, за сваки језик свој |
| This add-on is experimental | не означавати |
| This add-on requires payment… | не означавати |
| Categories | **Language Support** (може до три категорије; ова је довољна) |
| Support email | адреса на коју корисници могу да пишу; види се јавно, па може и да остане празно |
| Support website | `https://github.com/JohnnyNT/NTransliteracija-Firefox/issues` |
| License | **The Unlicense** ако је на листи; ако није, **Custom** и у поље налепити цео текст из фајла `LICENSE` |
| This add-on has a privacy policy | није обавезно, јер додатак ништа не шаље са рачунара. Ако желиш да је корисници ипак виде, означи и налепи текст из `PRIVATNOST.md` (сајт тражи текст, не адресу). |
| Notes for Reviewers | текст из одељка „Напомена за прегледаче“ одоздо |

Основни језик додатка је српски, па се при слању уписује српски опис. Енглески опис се додаје после слања, на страни за уређивање додатка (**Edit Product Page**), где свако поље има избор језика.

### 5. Слање

Кликни **Submit Version**. Стиже имејл са потврдом. Додатак обично буде потписан и видљив на сајту убрзо после слања, а Mozilla-ини прегледачи могу да га прегледају и накнадно. Ако нешто замере, јаве имејлом шта треба исправити.

### 6. Слике и остало

Кад је додатак послат, на његовој страни за уређивање (**Edit Product Page**) у делу **Images** додај:

- иконицу `store/slike/ikonica-128.png` (ако сајт није сам узео ону из пакета);
- слике екрана `store/slike/sr/1.png` до `4.png`, а за енглески `store/slike/en/1.png` до `4.png`. Уз сваку слику може да се упише кратак опис.

У делу **Additional Details** може да се упише **Homepage**: `https://ntransliterate.dzoni.net/`.

### 7. Кад додатак добије своју адресу

Адресу стране додатка на сајту (изгледа као `https://addons.mozilla.org/firefox/addon/ntransliteracija/`) треба уписати у `README.md`, у одељак „Инсталација“, уместо упутства за ручно учитавање.

### 8. Свака следећа верзија

1. Повећај број верзије у `package.json`.
2. Покрени `npm run package`.
3. На сајту отвори додатак, кликни **Upload New Version**, пошаљи нови zip и нови zip са изворним кôдом.

Назнака `ntransliteracija@dzoni.net` у `manifest.json` (поље `browser_specific_settings.gecko.id`) је трајно име додатка на сајту. Не сме да се мења после прве објаве, иначе га сајт сматра другим додатком.

## Опис

Поље за опис на сајту прима једноставан Markdown: подебљан текст, листе и везе, али не и наслове. Зато су наслови одељака подебљани редови. Први пасус има најважније у мање од 250 знакова, како сајт препоручује; укупна дужина није ограничена.

### Српски

```
**НТранслитерација** пресловљава српски текст на веб-странама са латинице на ћирилицу и обрнуто, једним кликом: целу страну или само означени текст. Памти сајт, енглеске речи оставља на миру и ништа не шаље на интернет.

**Шта ради**

- **Цела страна:** клик на дугме додатка (или Alt+Shift+L) и цела страна је у другом писму. Још један клик враћа оригинал.
- **Само део текста:** означите текст, десни клик, „Преслови означени текст“ (или Alt+Shift+O). Ради и у пољима у која сами куцате.
- **Сам препознаје писмо:** латиницу пребацује у ћирилицу, а ћирилицу у латиницу.
- **Памти сајт:** када пресловите целу страну, тај сајт се убудуће сам приказује у изабраном писму, на свим својим странама.
- **Не квари оно што није српски:** енглеске реченице и речи, веб-адресе, имејл адресе, мерне јединице и римски бројеви остају какви јесу. Ко жели да се пресловљава баш све, то може да укључи у подешавањима.
- **Зна за изузетке:** „инјекција“, „конјункција“, „Танјуг“, „надживети“ и сличне речи пресловљава исправно.
- Не дира поља у која куцате ни програмски кôд на странама.

**Приватност**

Све се ради у вашем прегледачу. Додатак ништа не шаље на интернет и не прикупља податке. Нема налога, огласа ни праћења. Дозволу за сајт Firefox тражи тек када први пут пресловите целу страну на њему, и само за тај сајт.

**Подешавања**

Подешавања су на српском, а једним кликом могу да се пребаце на енглески. Тамо можете да искључите препознавање страних речи, да искључите памћење сајтова и да видите и уклоните запамћене сајтове.

**Шта треба знати**

Додатак нема речник свих имена на свету, па се понеко страно име преслови слово по слово. Текст писан без квачица („sta“ уместо „šta“) остаје без њих.

**Бесплатно и слободно**

Додатак је бесплатан, а програмски кôд је јавно власништво. Аутор је Никола Томић. Постоји и веб апликација: [ntransliterate.dzoni.net](https://ntransliterate.dzoni.net/)
```

### Енглески

```
**NTransliteracija** converts Serbian text on web pages from Latin to Cyrillic script and back, in one click: the whole page or just the text you select. It remembers sites, leaves English words alone and sends nothing to the internet.

**What it does**

- **The whole page:** click the extension's button (or press Alt+Shift+L) and the whole page is in the other script. Click again to restore the original.
- **Only a part of the text:** select it, right-click, "Transliterate the selected text" (or press Alt+Shift+O). This also works in the fields you type in.
- **Detects the script by itself:** Latin becomes Cyrillic, and Cyrillic becomes Latin.
- **Remembers a site:** once you convert a whole page, that site shows up in the chosen script by itself from then on, on all of its pages.
- **Leaves alone what is not Serbian:** English sentences and words, web and email addresses, units and Roman numerals stay as they are. If you want everything converted, you can turn that on in the settings.
- **Knows the exceptions:** words such as "injekcija", "konjunkcija", "Tanjug" and "nadživeti" are converted correctly.
- Does not touch the fields you type in or program code on pages.

**Privacy**

Everything happens in your browser. The extension sends nothing to the internet and collects no data. There are no accounts, ads or tracking. Firefox asks for permission for a site only the first time you convert a whole page on it, and only for that site.

**Settings**

The settings page is in Serbian and can be switched to English with one click. There you can turn off the recognition of foreign words, turn off remembering sites, and see and remove the remembered sites.

**Good to know**

The extension has no dictionary of every name in the world, so some foreign names are converted letter by letter. Text written without diacritics ("sta" instead of "šta") stays without them.

**Free and open**

The extension is free and its code is in the public domain. The author is Nikola Tomić. There is also a web app: [ntransliterate.dzoni.net](https://ntransliterate.dzoni.net/)
```

## Напомена за прегледаче

Пише се на енглеском, јер је читају Mozilla-ини прегледачи.

```
What it does: transliterates Serbian text on web pages between the Latin and Cyrillic scripts, for the whole page (toolbar button, Alt+Shift+L, or the page context menu) or for the selected text (context menu or Alt+Shift+O). No account or setup is needed to test it; any page with Serbian Latin text will do, for example a Serbian news site.

Data: the extension makes no network requests and collects nothing. data_collection_permissions is "none".

Permissions: activeTab, scripting, contextMenus and storage. Host access is optional (optional_host_permissions) and is never granted at installation. When the user converts a whole page on a site for the first time, the extension asks for that one site, so that the site can be shown in the chosen script on later visits (a content script registered with scripting.registerContentScripts for the remembered sites only). The user can also allow all sites at once on the settings page. If the user refuses, the extension still works on a click through activeTab.

localStorage: the background script keeps a small copy of the extension's own settings there (already stored in storage.local), only because permissions.request has to be called synchronously in the click handler, before storage.local can be read.

Source code: the four scripts are bundled with esbuild, not minified. BUILD.md in the source package has the build steps: "npm ci" and "npm run build" produce dist/firefox/, identical to the uploaded package. Built with Node.js 22 on Ubuntu 24.04 x86-64; esbuild is the only dependency, pinned in package-lock.json.

The extension is also available for Chrome. The code is in the public domain (The Unlicense): https://github.com/JohnnyNT/NTransliteracija-Firefox
```
