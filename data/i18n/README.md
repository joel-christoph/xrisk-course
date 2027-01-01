# How to translate a sentence

The pages of this site are written in English. Each file in this folder has the sentences of one language: on the left the English sentence, on the right its translation. Programs made the translations. A correction from somebody who speaks the language is always welcome.

A new or changed English sentence stays English on the other pages until every file has its translation. `GAPS=gaps.json node build.mjs` lists the missing ones with the pages on which they stand.

## The marks

- `#` is a number. If the order changes, number all of them: `#1`, `#2`. `{a}` is a finished part, for example a date, a name or a list. `<a>…</a>` is a link or a bold word. Each mark of the English sentence has to be in the translation, exactly as often.
- `{a}` comes in its basic form and cannot get an ending. Build the sentence around it, if necessary with a colon.
- A number with a decimal point or a comma stands in the key as it is ("5.3 billion", "15,000"), because many languages write it differently.
- `# days (few)` is the form of `# days` for the plural rule "few". The head of `lib/i18n.mjs` explains the keys.

## The rules

- Say exactly what the English sentence says, in short and natural sentences. No em dashes, no advertising.
- Use the words that the file already has. Look them up with their English form: "Unit", "Path", "Required readings", "Risk", "Hazard", "Exposure", "Vulnerability", "Resilience".
- Hazard, risk and threat are three different things.
- Names of persons, titles of readings, "FernUniversität in Hagen", "ParEvo" and "Intelligence Rising" stay as they are. In running text, languages with another script write a person's name in their script with the Latin form in brackets. Greek keeps the Latin form.
- Treaties, laws and bodies have their official name in the language if there is one.
- Keep the form of address and the quotation marks of the table. Short words on buttons.

| File | Language | Address | Quotation marks | 8 percent | 15,000 and 2.5 |
|---|---|---|---|---|---|
| ar | Arabic | singular | «…» | 8% | 15,000 and 2.5 |
| bg | Bulgarian | вие | „…“ | 8% | 15 000 and 2,5 |
| bn | Bengali | আপনি | “…” | 8% | 15,000 and 2.5 |
| cs | Czech | vy | „…“ | 8 % | 15 000 and 2,5 |
| da | Danish | du | ”…” | 8 % | 15.000 and 2,5 |
| de | German | Sie | „…“ | 8 % | 15.000 and 2,5 |
| el | Greek | εσείς | «…» | 8% | 15.000 and 2,5 |
| es | Spanish | tú | «…» | 8 % | 15 000 and 2,5 |
| et | Estonian | teie, buttons singular | „…“ | 8% | 15 000 and 2,5 |
| fa | Persian | شما | «…» | 8% | 15,000 and 2.5 |
| fi | Finnish | sinä | ”…” | 8 % | 15 000 and 2,5 |
| fr | French | vous | « … » | 8 % | 15 000 and 2,5 |
| ga | Irish | tú | “…” | 8% | 15,000 and 2.5 |
| hi | Hindi | आप | “…” | 8% | 15,000 and 2.5 |
| hr | Croatian | vi, buttons singular | „…” | 8 % | 15.000 and 2,5 |
| hu | Hungarian | Ön | „…” | 8% | 15 000 and 2,5 |
| id | Indonesian | Anda | “…” | 8% | 15.000 and 2,5 |
| it | Italian | tu | «…» | 8% | 15.000 and 2,5 |
| ja | Japanese | です and ます | 「…」 | 8% | 15,000 and 2.5 |
| ko | Korean | 합니다 and 하세요 | “…” and ‘…’ | 8% | 15,000 and 2.5 |
| lt | Lithuanian | jūs | „…“ | 8 % | 15 000 and 2,5 |
| lv | Latvian | jūs | “…” | 8% | 15 000 and 2,5 |
| mt | Maltese | int | “…” | 8% | 15,000 and 2.5 |
| nl | Dutch | je | “…” | 8% | 15.000 and 2,5 |
| pl | Polish | ty | „…” | 8% | 15 000 and 2,5 |
| pt | Portuguese (Brazil) | você | “…” | 8% | 15.000 and 2,5 |
| ro | Romanian | dumneavoastră | „…” | 8 % | 15.000 and 2,5 |
| ru | Russian | вы | «…» | 8 % | 15 000 and 2,5 |
| sk | Slovak | vy | „…“ | 8 % | 15 000 and 2,5 |
| sl | Slovenian | vi, buttons singular | „…“ | 8 % | 15.000 and 2,5 |
| sv | Swedish | du | ”…” | 8 % | 15 000 and 2,5 |
| sw | Swahili | wewe | “…” | 8% | 15,000 and 2.5 |
| tr | Turkish | siz | “…” | %8 | 15.000 and 2,5 |
| uk | Ukrainian | ви | «…» | 8 % | 15 000 and 2,5 |
| ur | Urdu | آپ | “…” | 8% | 15,000 and 2.5 |
| vi | Vietnamese | bạn | “…” | 8% | 15.000 and 2,5 |
| zh | Chinese | 你 | 《…》 and “…” | 8% | 15,000 and 2.5 |
