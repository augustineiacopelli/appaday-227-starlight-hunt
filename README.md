# Starlight Hunt (AppADay 227)

A family Christmas creature hunt through your phone camera. Find 64 original winter and Nativity creatures, toss a star ornament to catch them, decorate a family Christmas tree, fill a Nativity scene, follow dated side quests from Las Posadas to Epiphany, and hunt together across phones.

Live at https://augustineiacopelli.github.io/appaday-227-starlight-hunt/ once pushed. Category G (Games), accent #276EB7. One `index.html`, no build step for players, no AI, no API key.

Forked from AppADay 177 Hallow Hunt. Every creature, ornament, scene and carol is drawn or played in code. Nothing is traced, sampled or borrowed.

## How to play

Start Hunt, turn slowly and look for creatures. With motion and camera allowed the world is your room; otherwise you hunt in a snowy village (Settings, View). Tap a creature, then swipe the star ornament up to throw it. Land it inside the shrinking ring for a Great or Excellent throw, and spin it before the swipe for a curveball. Stage 3 creatures breathe gusts of wind that push a throw sideways. Long press the throw to change its look once you have earned another.

Holy persons are never creatures to catch. The Nativity animals (Oxmund, Doncarry, the lambs, the doves and the three camels of the Magi) are **gathered**, not caught, and walk into the Nativity scene at Home. Mary, Joseph, the Child, the angel, the shepherds and the Magi are figures that appear by date and by quest.

## The season calendar

Dates are computed for any year from the device date: Advent from the fourth Sunday before Christmas, Gaudete (rose) week, Christmas, the Holy Family, Mary Mother of God, the US Epiphany Sunday and the Baptism of the Lord. Between Baptism and Advent only secular winter creatures appear, so the app plays all year. Side quests: The Lost Sheep, Las Posadas, Workshop Woes, Snowman Builder, Gloria Night, Good King Wenceslas, Holy Innocents, Mary Mother of God, Follow the Star (ends with the chalk blessing 20+C+M+B+year on a door photo).

## Family Party and sync (optional)

Everything above works with no setup. To play together across phones the app uses the shared **AppADay Sync** backend (Google Apps Script, one deployment for every app, version 2).

**One time setup (Stino):**

1. In the AppADay Sync Apps Script project, make sure the code is backend version 2 (`BACKEND_VERSION = 2`, the `AppsScript-Code.gs` in the appaday-217-closeout repo). If it is older, paste it over, then Deploy > Manage deployments > pencil > Version: New version > Deploy. Do not make a new deployment, so the URL stays the same.
2. Check: opening `<exec URL>?app=227&pass=<master passphrase>&head=1` in a browser returns only `{"rev":...,"updatedAt":...}`. If it returns a `data` field too, version 1 is still live; the app still works but checks every 60 seconds instead of every 5 and Settings says "Ask for the backend update".
3. Project Settings > Script Properties > Add: name `SYNC_PASSPHRASE_227`, value a new passphrase of 12 or more characters. This is the one the family types into their phones. It opens app 227 only and never the other apps, so do **not** use the master passphrase here.

**On each phone:** Settings > Family sync, paste the exec URL and the 227 passphrase, Turn on sync. Faster: on a phone that already syncs, Settings > Family sync > Show sync QR for another phone. On the other phone, Settings > Family sync > Scan a QR from another phone (or Party > Scan a join QR) opens a scanner inside the app, so the phone stays in the installed web app; it confirms Turn on sync after the scan. The code is also a normal link, and the scanner has a paste box if the camera is not available. The code holds only the sync address and the 227 passphrase, no party.

**Party:** Family board or Home > Party > Start a Family Party. The join sheet shows a QR code and link. Another phone opens it from its camera app, picks which hunter is joining (or makes one) and is in. A party lasts 3 hours.

- **Shared creatures.** Every phone computes the same creature from the party code and the minute, at the same compass direction, with no network traffic. A ribbon marks them and a small radar shows where they are. Compass placement uses the phone's compass; indoors expect 15 to 30 degrees of drift, so look around rather than aim precisely. Without a compass the directions are relative to where each hunt started.
- **Team Catch.** Catch the same shared creature as another hunter within 5 minutes: both get +100 XP and 3 candy, once.
- **Gifts.** Give 5 candy or a spare creature (never your last) to a hunter on another phone. The gift waits in the family file and is credited once, however many times either phone syncs.
- **Snow Squall.** The host can start a 30 minute boss. A giant Frost Yeti moves 90 degrees every 5 minutes. Everyone's star ornaments count (Nice 1, Great 2, Excellent 3, curveball +1) toward the shared total of 40 per hunter. Win and everyone who threw gets the Squall Breaker ornament, 20 Yeti candy and a guaranteed glowing Yetling.
- **Near real time.** While a party is on, the app checks for news every 5 seconds and writes catches, gifts and boss hits within 5 seconds. Otherwise it checks every 30 seconds and writes every 15, plus a last write when the app is hidden. Offline play is saved and sent when the connection returns.

## Players, sign-in and the leaderboard

Each hunter is a player with a name, a colour and an optional 4 digit PIN. Up to 8 players share one phone. With sync on, a player follows you: Family board > Sign in a player, pick the player from the family list and enter the PIN, and the phone rebuilds the player (level, Starbook, candy, ornaments, quests) from a small portable profile. Only one phone owns a player at a time. The phone that is displaced folds anything it earned and had not yet synced into the player, then shows "Signed in on another phone" and is read only until someone signs in there again.

The PIN keeps brothers and sisters out of each other's players. It is **not real security**: it is a SHA-256 hash in a file everyone with the passphrase can read. Forgot a PIN? Any phone with the passphrase can use Sign in a player > Forgot the PIN, type RESET, and take the player over with the PIN cleared.

The leaderboard (Home, Party sheet, Family board) has Today, This week, All time and Party tabs, with ties sharing a rank, a cloud badge for players on other phones and a crown for first place. Without sync it ranks the players on that phone.

## Privacy

Only names, colours, counts, levels, ornaments, quest progress, gift records and party status go to the family file in your own Google Drive (folder "AppADay Sync"). **Everyone who has the 227 passphrase can see every hunter's name and stats.** Photos, camera pictures and location never leave the phone; the album only exists on the phone that took the photo, and signing a player in elsewhere does not move photos. The camera is never recorded unless you press the shutter, and the shutter saves the picture only on that phone.

## Storage

IndexedDB `appaday-227-starlighthunt` (profiles, photos, meta including the device id and sync state) and localStorage `appaday-227-starlighthunt.settings`. Backup and Restore in Settings save every hunter as a JSON file (not photos).

## Tests

`node app/test.js` runs 89 pure core checks (CATCH rules carried from 177, calendar, gates, quests, party spawns, merge, gifts, Team Catch, boss, portable profile, leaderboard, PIN and join links). The Playwright suites live in the project's ship folder: `tests/e2e.js` (single phone, 51 checks), `tests/party.js` (five phones against an in-process mock of the sync contract, 80 checks), `tests/contact.js` and `tests/shots.js` (art and layout review stills).

## Credits

Carols are public domain melodies played by the app itself: O Come, O Come, Emmanuel; Deck the Halls; We Three Kings; Angels We Have Heard on High. Scripture is lightly cited (Luke 2, Luke 15, Matthew 2, John 10). Version 2026-12-20.1.
