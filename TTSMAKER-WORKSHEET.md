# TTSMaker examination broadcast worksheet

22 jobs for 93 speech assets. The paste blocks contain 10395 characters including pause markers and newlines.

1. Open the [TTSMaker free converter](https://ttsmaker.com/zh-hk). In the AI voice library select the language, search by name and confirm the numeric ID.
2. Set speed to 1.0×, pitch to default, volume to 100%, and format to MP3. Turn off background music and audition mode. Keep the default paragraph pause.
3. Paste one complete code block per job. Complete the site’s verification as requested and download the full MP3 as the indicated batch filename in `D:\Timer\tts-downloads`. Follow the live quota and limits shown for the selected voice.
4. Listen through the source job against the ordered rows. Check the first and last words and each stated course, class group and page count. For each job, the operator confirms the voice, settings and script by saving the file under the matching filename.
5. Run `node scripts/audio.js --import` from `D:\Timer`. The importer removes the temporary four-second separators and normalizes each clip. The timer adds the existing 500 ms between clips. If a job is rejected, check the separators or synthesize its rows individually and save the corresponding expected MP3 filenames in the same folder.
6. Listen to the individual clips and run `npm run verify:release` once the complete pack is available.

## zh-01.mp3

Traditional Chinese · 雅婷 · voice ID 1601 · 1451 input characters

~~~text
各位同學好，考試即將開始，請注意以下事項：
((⏱️=4000))
書籍、筆記、紙張、平板及其他個人物品請收進背包，並將背包放在座位下方或教室前方。收進背包的電子器材請先關機。
((⏱️=4000))
手機或智慧手錶若未收進背包，請調至靜音，確保考試期間不會發出任何聲響，並將螢幕朝下放在桌上監考員看得到的地方。不得配戴或放在身上，考試期間也不得使用。
((⏱️=4000))
考試期間要上廁所請舉手，經同意才可離開，且不得攜帶任何電子器材。
((⏱️=4000))
學生證請正面朝上，放在考卷右上方。
((⏱️=4000))
考試時只能用我們發的計算紙打草稿；答案必須寫在考卷上，否則不予計分。考卷和計算紙都不得帶離考場。
((⏱️=4000))
請各位同學依照上述規定安置好個人物品，儘速入座，並等候監考員的下一步指示。
((⏱️=4000))
你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分一的考卷，有問題請舉手。
((⏱️=4000))
你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分一，零一到零四班的考卷，有問題請舉手。
((⏱️=4000))
你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分一，零五到零九班的考卷，有問題請舉手。
((⏱️=4000))
你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分一，十到十三班的考卷，有問題請舉手。
((⏱️=4000))
你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分一，十四到十六班的考卷，有問題請舉手。
((⏱️=4000))
你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分二的考卷，有問題請舉手。
((⏱️=4000))
你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分二，零一到零四班的考卷，有問題請舉手。
((⏱️=4000))
你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分二，零五到零九班的考卷，有問題請舉手。
((⏱️=4000))
你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分二，十到十三班的考卷，有問題請舉手。
((⏱️=4000))
你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分二，十四到十六班的考卷，有問題請舉手。
((⏱️=4000))
你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分三的考卷，有問題請舉手。
((⏱️=4000))
你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分三，零一到零四班的考卷，有問題請舉手。
((⏱️=4000))
你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分三，零五到零九班的考卷，有問題請舉手。
((⏱️=4000))
你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分三，十到十三班的考卷，有問題請舉手。
((⏱️=4000))
你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分三，十四到十六班的考卷，有問題請舉手。
((⏱️=4000))
你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分四的考卷，有問題請舉手。
~~~

| Order | Asset ID | Expected filename | Exact spoken text |
| --- | --- | --- | --- |
| 1 | welcome-zh | welcome-zh.mp3 | 各位同學好，考試即將開始，請注意以下事項： |
| 2 | bags-zh | bags-zh.mp3 | 書籍、筆記、紙張、平板及其他個人物品請收進背包，並將背包放在座位下方或教室前方。收進背包的電子器材請先關機。 |
| 3 | devices-zh | devices-zh.mp3 | 手機或智慧手錶若未收進背包，請調至靜音，確保考試期間不會發出任何聲響，並將螢幕朝下放在桌上監考員看得到的地方。不得配戴或放在身上，考試期間也不得使用。 |
| 4 | toilet-zh | toilet-zh.mp3 | 考試期間要上廁所請舉手，經同意才可離開，且不得攜帶任何電子器材。 |
| 5 | id-zh | id-zh.mp3 | 學生證請正面朝上，放在考卷右上方。 |
| 6 | scratch-zh | scratch-zh.mp3 | 考試時只能用我們發的計算紙打草稿；答案必須寫在考卷上，否則不予計分。考卷和計算紙都不得帶離考場。 |
| 7 | take-seats-zh | take-seats-zh.mp3 | 請各位同學依照上述規定安置好個人物品，儘速入座，並等候監考員的下一步指示。 |
| 8 | cover-1-0-zh | cover-1-0-zh.mp3 | 你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分一的考卷，有問題請舉手。 |
| 9 | cover-1-1-zh | cover-1-1-zh.mp3 | 你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分一，零一到零四班的考卷，有問題請舉手。 |
| 10 | cover-1-2-zh | cover-1-2-zh.mp3 | 你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分一，零五到零九班的考卷，有問題請舉手。 |
| 11 | cover-1-3-zh | cover-1-3-zh.mp3 | 你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分一，十到十三班的考卷，有問題請舉手。 |
| 12 | cover-1-4-zh | cover-1-4-zh.mp3 | 你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分一，十四到十六班的考卷，有問題請舉手。 |
| 13 | cover-2-0-zh | cover-2-0-zh.mp3 | 你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分二的考卷，有問題請舉手。 |
| 14 | cover-2-1-zh | cover-2-1-zh.mp3 | 你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分二，零一到零四班的考卷，有問題請舉手。 |
| 15 | cover-2-2-zh | cover-2-2-zh.mp3 | 你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分二，零五到零九班的考卷，有問題請舉手。 |
| 16 | cover-2-3-zh | cover-2-3-zh.mp3 | 你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分二，十到十三班的考卷，有問題請舉手。 |
| 17 | cover-2-4-zh | cover-2-4-zh.mp3 | 你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分二，十四到十六班的考卷，有問題請舉手。 |
| 18 | cover-3-0-zh | cover-3-0-zh.mp3 | 你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分三的考卷，有問題請舉手。 |
| 19 | cover-3-1-zh | cover-3-1-zh.mp3 | 你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分三，零一到零四班的考卷，有問題請舉手。 |
| 20 | cover-3-2-zh | cover-3-2-zh.mp3 | 你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分三，零五到零九班的考卷，有問題請舉手。 |
| 21 | cover-3-3-zh | cover-3-3-zh.mp3 | 你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分三，十到十三班的考卷，有問題請舉手。 |
| 22 | cover-3-4-zh | cover-3-4-zh.mp3 | 你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分三，十四到十六班的考卷，有問題請舉手。 |
| 23 | cover-4-0-zh | cover-4-0-zh.mp3 | 你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分四的考卷，有問題請舉手。 |

## zh-02.mp3

Traditional Chinese · 雅婷 · voice ID 1601 · 1140 input characters

~~~text
你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分四，零一到零四班的考卷，有問題請舉手。
((⏱️=4000))
你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分四，零五到零九班的考卷，有問題請舉手。
((⏱️=4000))
你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分四，十到十三班的考卷，有問題請舉手。
((⏱️=4000))
你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分四，十四到十六班的考卷，有問題請舉手。
((⏱️=4000))
請在封面寫上姓名和學號，請先不要翻開考卷。
((⏱️=4000))
請先不要翻開考卷，並等候助教宣布開始作答。
((⏱️=4000))
正式開始作答後，請先確認考卷是否完整。如有缺頁或印刷不清，請立即舉手。
((⏱️=4000))
正式開始作答後，請先確認考卷共一頁。如有缺頁或印刷不清，請立即舉手。
((⏱️=4000))
正式開始作答後，請先確認考卷共二頁。如有缺頁或印刷不清，請立即舉手。
((⏱️=4000))
正式開始作答後，請先確認考卷共三頁。如有缺頁或印刷不清，請立即舉手。
((⏱️=4000))
正式開始作答後，請先確認考卷共四頁。如有缺頁或印刷不清，請立即舉手。
((⏱️=4000))
正式開始作答後，請先確認考卷共五頁。如有缺頁或印刷不清，請立即舉手。
((⏱️=4000))
正式開始作答後，請先確認考卷共六頁。如有缺頁或印刷不清，請立即舉手。
((⏱️=4000))
正式開始作答後，請先確認考卷共七頁。如有缺頁或印刷不清，請立即舉手。
((⏱️=4000))
正式開始作答後，請先確認考卷共八頁。如有缺頁或印刷不清，請立即舉手。
((⏱️=4000))
正式開始作答後，請先確認考卷共九頁。如有缺頁或印刷不清，請立即舉手。
((⏱️=4000))
正式開始作答後，請先確認考卷共十頁。如有缺頁或印刷不清，請立即舉手。
((⏱️=4000))
正式開始作答後，請先確認考卷共十一頁。如有缺頁或印刷不清，請立即舉手。
((⏱️=4000))
正式開始作答後，請先確認考卷共十二頁。如有缺頁或印刷不清，請立即舉手。
((⏱️=4000))
正式開始作答後，請先確認考卷共十三頁。如有缺頁或印刷不清，請立即舉手。
((⏱️=4000))
正式開始作答後，請先確認考卷共十四頁。如有缺頁或印刷不清，請立即舉手。
((⏱️=4000))
正式開始作答後，請先確認考卷共十五頁。如有缺頁或印刷不清，請立即舉手。
((⏱️=4000))
正式開始作答後，請先確認考卷共十六頁。如有缺頁或印刷不清，請立即舉手。
~~~

| Order | Asset ID | Expected filename | Exact spoken text |
| --- | --- | --- | --- |
| 1 | cover-4-1-zh | cover-4-1-zh.mp3 | 你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分四，零一到零四班的考卷，有問題請舉手。 |
| 2 | cover-4-2-zh | cover-4-2-zh.mp3 | 你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分四，零五到零九班的考卷，有問題請舉手。 |
| 3 | cover-4-3-zh | cover-4-3-zh.mp3 | 你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分四，十到十三班的考卷，有問題請舉手。 |
| 4 | cover-4-4-zh | cover-4-4-zh.mp3 | 你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分四，十四到十六班的考卷，有問題請舉手。 |
| 5 | name-zh | name-zh.mp3 | 請在封面寫上姓名和學號，請先不要翻開考卷。 |
| 6 | wait-zh | wait-zh.mp3 | 請先不要翻開考卷，並等候助教宣布開始作答。 |
| 7 | pages-0-zh | pages-0-zh.mp3 | 正式開始作答後，請先確認考卷是否完整。如有缺頁或印刷不清，請立即舉手。 |
| 8 | pages-1-zh | pages-1-zh.mp3 | 正式開始作答後，請先確認考卷共一頁。如有缺頁或印刷不清，請立即舉手。 |
| 9 | pages-2-zh | pages-2-zh.mp3 | 正式開始作答後，請先確認考卷共二頁。如有缺頁或印刷不清，請立即舉手。 |
| 10 | pages-3-zh | pages-3-zh.mp3 | 正式開始作答後，請先確認考卷共三頁。如有缺頁或印刷不清，請立即舉手。 |
| 11 | pages-4-zh | pages-4-zh.mp3 | 正式開始作答後，請先確認考卷共四頁。如有缺頁或印刷不清，請立即舉手。 |
| 12 | pages-5-zh | pages-5-zh.mp3 | 正式開始作答後，請先確認考卷共五頁。如有缺頁或印刷不清，請立即舉手。 |
| 13 | pages-6-zh | pages-6-zh.mp3 | 正式開始作答後，請先確認考卷共六頁。如有缺頁或印刷不清，請立即舉手。 |
| 14 | pages-7-zh | pages-7-zh.mp3 | 正式開始作答後，請先確認考卷共七頁。如有缺頁或印刷不清，請立即舉手。 |
| 15 | pages-8-zh | pages-8-zh.mp3 | 正式開始作答後，請先確認考卷共八頁。如有缺頁或印刷不清，請立即舉手。 |
| 16 | pages-9-zh | pages-9-zh.mp3 | 正式開始作答後，請先確認考卷共九頁。如有缺頁或印刷不清，請立即舉手。 |
| 17 | pages-10-zh | pages-10-zh.mp3 | 正式開始作答後，請先確認考卷共十頁。如有缺頁或印刷不清，請立即舉手。 |
| 18 | pages-11-zh | pages-11-zh.mp3 | 正式開始作答後，請先確認考卷共十一頁。如有缺頁或印刷不清，請立即舉手。 |
| 19 | pages-12-zh | pages-12-zh.mp3 | 正式開始作答後，請先確認考卷共十二頁。如有缺頁或印刷不清，請立即舉手。 |
| 20 | pages-13-zh | pages-13-zh.mp3 | 正式開始作答後，請先確認考卷共十三頁。如有缺頁或印刷不清，請立即舉手。 |
| 21 | pages-14-zh | pages-14-zh.mp3 | 正式開始作答後，請先確認考卷共十四頁。如有缺頁或印刷不清，請立即舉手。 |
| 22 | pages-15-zh | pages-15-zh.mp3 | 正式開始作答後，請先確認考卷共十五頁。如有缺頁或印刷不清，請立即舉手。 |
| 23 | pages-16-zh | pages-16-zh.mp3 | 正式開始作答後，請先確認考卷共十六頁。如有缺頁或印刷不清，請立即舉手。 |

## zh-03.mp3

Traditional Chinese · 雅婷 · voice ID 1601 · 41 input characters

~~~text
開考四十分鐘後才可交卷離場；結束前十分鐘起，須等所有考卷收回並點算核實後才可離開。
~~~

| Order | Asset ID | Expected filename | Exact spoken text |
| --- | --- | --- | --- |
| 1 | leave-zh | leave-zh.mp3 | 開考四十分鐘後才可交卷離場；結束前十分鐘起，須等所有考卷收回並點算核實後才可離開。 |

## en-01.mp3

American English · Peter · voice ID 147 · 465 input characters

~~~text
Hello, everyone. The exam is about to begin. Please note the following:
((⏱️=4000))
Put books, notes, paper, tablets and other personal items in your bag, and place it under your chair or at the front of the room. Switch off any device that makes noise.
((⏱️=4000))
If you keep your phone or smartwatch with you, set it to silent and place it face down on the table where the proctors can see it. Do not wear it or keep it on you, and do not use it during the exam.
~~~

| Order | Asset ID | Expected filename | Exact spoken text |
| --- | --- | --- | --- |
| 1 | welcome-en | welcome-en.mp3 | Hello, everyone. The exam is about to begin. Please note the following: |
| 2 | bags-en | bags-en.mp3 | Put books, notes, paper, tablets and other personal items in your bag, and place it under your chair or at the front of the room. Switch off any device that makes noise. |
| 3 | devices-en | devices-en.mp3 | If you keep your phone or smartwatch with you, set it to silent and place it face down on the table where the proctors can see it. Do not wear it or keep it on you, and do not use it during the exam. |

## en-02.mp3

American English · Peter · voice ID 147 · 424 input characters

~~~text
If you need the toilet during the exam, raise your hand and wait for approval. Do not take any electronic device with you.
((⏱️=4000))
Place your student ID face up at the top right of your exam paper.
((⏱️=4000))
During the exam, use only the scratch paper we provide for rough work. All answers must be written on the exam paper, or they will not be graded. Neither the exam paper nor the scratch paper may leave the room.
~~~

| Order | Asset ID | Expected filename | Exact spoken text |
| --- | --- | --- | --- |
| 1 | toilet-en | toilet-en.mp3 | If you need the toilet during the exam, raise your hand and wait for approval. Do not take any electronic device with you. |
| 2 | id-en | id-en.mp3 | Place your student ID face up at the top right of your exam paper. |
| 3 | scratch-en | scratch-en.mp3 | During the exam, use only the scratch paper we provide for rough work. All answers must be written on the exam paper, or they will not be graded. Neither the exam paper nor the scratch paper may leave the room. |

## en-03.mp3

American English · Peter · voice ID 147 · 396 input characters

~~~text
In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus One. If not, raise your hand.
((⏱️=4000))
In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus One, Classes one to four. If not, raise your hand.
~~~

| Order | Asset ID | Expected filename | Exact spoken text |
| --- | --- | --- | --- |
| 1 | cover-1-0-en | cover-1-0-en.mp3 | In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus One. If not, raise your hand. |
| 2 | cover-1-1-en | cover-1-1-en.mp3 | In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus One, Classes one to four. If not, raise your hand. |

## en-04.mp3

American English · Peter · voice ID 147 · 422 input characters

~~~text
In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus One, Classes five to nine. If not, raise your hand.
((⏱️=4000))
In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus One, Classes ten to thirteen. If not, raise your hand.
~~~

| Order | Asset ID | Expected filename | Exact spoken text |
| --- | --- | --- | --- |
| 1 | cover-1-2-en | cover-1-2-en.mp3 | In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus One, Classes five to nine. If not, raise your hand. |
| 2 | cover-1-3-en | cover-1-3-en.mp3 | In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus One, Classes ten to thirteen. If not, raise your hand. |

## en-05.mp3

American English · Peter · voice ID 147 · 404 input characters

~~~text
In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus One, Classes fourteen to sixteen. If not, raise your hand.
((⏱️=4000))
In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus Two. If not, raise your hand.
~~~

| Order | Asset ID | Expected filename | Exact spoken text |
| --- | --- | --- | --- |
| 1 | cover-1-4-en | cover-1-4-en.mp3 | In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus One, Classes fourteen to sixteen. If not, raise your hand. |
| 2 | cover-2-0-en | cover-2-0-en.mp3 | In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus Two. If not, raise your hand. |

## en-06.mp3

American English · Peter · voice ID 147 · 418 input characters

~~~text
In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus Two, Classes one to four. If not, raise your hand.
((⏱️=4000))
In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus Two, Classes five to nine. If not, raise your hand.
~~~

| Order | Asset ID | Expected filename | Exact spoken text |
| --- | --- | --- | --- |
| 1 | cover-2-1-en | cover-2-1-en.mp3 | In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus Two, Classes one to four. If not, raise your hand. |
| 2 | cover-2-2-en | cover-2-2-en.mp3 | In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus Two, Classes five to nine. If not, raise your hand. |

## en-07.mp3

American English · Peter · voice ID 147 · 429 input characters

~~~text
In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus Two, Classes ten to thirteen. If not, raise your hand.
((⏱️=4000))
In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus Two, Classes fourteen to sixteen. If not, raise your hand.
~~~

| Order | Asset ID | Expected filename | Exact spoken text |
| --- | --- | --- | --- |
| 1 | cover-2-3-en | cover-2-3-en.mp3 | In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus Two, Classes ten to thirteen. If not, raise your hand. |
| 2 | cover-2-4-en | cover-2-4-en.mp3 | In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus Two, Classes fourteen to sixteen. If not, raise your hand. |

## en-08.mp3

American English · Peter · voice ID 147 · 400 input characters

~~~text
In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus Three. If not, raise your hand.
((⏱️=4000))
In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus Three, Classes one to four. If not, raise your hand.
~~~

| Order | Asset ID | Expected filename | Exact spoken text |
| --- | --- | --- | --- |
| 1 | cover-3-0-en | cover-3-0-en.mp3 | In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus Three. If not, raise your hand. |
| 2 | cover-3-1-en | cover-3-1-en.mp3 | In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus Three, Classes one to four. If not, raise your hand. |

## en-09.mp3

American English · Peter · voice ID 147 · 426 input characters

~~~text
In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus Three, Classes five to nine. If not, raise your hand.
((⏱️=4000))
In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus Three, Classes ten to thirteen. If not, raise your hand.
~~~

| Order | Asset ID | Expected filename | Exact spoken text |
| --- | --- | --- | --- |
| 1 | cover-3-2-en | cover-3-2-en.mp3 | In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus Three, Classes five to nine. If not, raise your hand. |
| 2 | cover-3-3-en | cover-3-3-en.mp3 | In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus Three, Classes ten to thirteen. If not, raise your hand. |

## en-10.mp3

American English · Peter · voice ID 147 · 407 input characters

~~~text
In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus Three, Classes fourteen to sixteen. If not, raise your hand.
((⏱️=4000))
In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus Four. If not, raise your hand.
~~~

| Order | Asset ID | Expected filename | Exact spoken text |
| --- | --- | --- | --- |
| 1 | cover-3-4-en | cover-3-4-en.mp3 | In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus Three, Classes fourteen to sixteen. If not, raise your hand. |
| 2 | cover-4-0-en | cover-4-0-en.mp3 | In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus Four. If not, raise your hand. |

## en-11.mp3

American English · Peter · voice ID 147 · 420 input characters

~~~text
In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus Four, Classes one to four. If not, raise your hand.
((⏱️=4000))
In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus Four, Classes five to nine. If not, raise your hand.
~~~

| Order | Asset ID | Expected filename | Exact spoken text |
| --- | --- | --- | --- |
| 1 | cover-4-1-en | cover-4-1-en.mp3 | In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus Four, Classes one to four. If not, raise your hand. |
| 2 | cover-4-2-en | cover-4-2-en.mp3 | In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus Four, Classes five to nine. If not, raise your hand. |

## en-12.mp3

American English · Peter · voice ID 147 · 431 input characters

~~~text
In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus Four, Classes ten to thirteen. If not, raise your hand.
((⏱️=4000))
In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus Four, Classes fourteen to sixteen. If not, raise your hand.
~~~

| Order | Asset ID | Expected filename | Exact spoken text |
| --- | --- | --- | --- |
| 1 | cover-4-3-en | cover-4-3-en.mp3 | In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus Four, Classes ten to thirteen. If not, raise your hand. |
| 2 | cover-4-4-en | cover-4-4-en.mp3 | In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus Four, Classes fourteen to sixteen. If not, raise your hand. |

## en-13.mp3

American English · Peter · voice ID 147 · 443 input characters

~~~text
Write your name and student ID on the cover. Do not open your exam paper yet.
((⏱️=4000))
Do not open your exam paper yet. Please wait until we tell you to begin.
((⏱️=4000))
Once the exam begins, check that your exam paper is complete. If any pages are missing or unclear, raise your hand immediately.
((⏱️=4000))
Once the exam begins, check that your exam paper has one page. If any pages are missing or unclear, raise your hand immediately.
~~~

| Order | Asset ID | Expected filename | Exact spoken text |
| --- | --- | --- | --- |
| 1 | name-en | name-en.mp3 | Write your name and student ID on the cover. Do not open your exam paper yet. |
| 2 | wait-en | wait-en.mp3 | Do not open your exam paper yet. Please wait until we tell you to begin. |
| 3 | pages-0-en | pages-0-en.mp3 | Once the exam begins, check that your exam paper is complete. If any pages are missing or unclear, raise your hand immediately. |
| 4 | pages-1-en | pages-1-en.mp3 | Once the exam begins, check that your exam paper has one page. If any pages are missing or unclear, raise your hand immediately. |

## en-14.mp3

American English · Peter · voice ID 147 · 416 input characters

~~~text
Once the exam begins, check that your exam paper has two pages. If any pages are missing or unclear, raise your hand immediately.
((⏱️=4000))
Once the exam begins, check that your exam paper has three pages. If any pages are missing or unclear, raise your hand immediately.
((⏱️=4000))
Once the exam begins, check that your exam paper has four pages. If any pages are missing or unclear, raise your hand immediately.
~~~

| Order | Asset ID | Expected filename | Exact spoken text |
| --- | --- | --- | --- |
| 1 | pages-2-en | pages-2-en.mp3 | Once the exam begins, check that your exam paper has two pages. If any pages are missing or unclear, raise your hand immediately. |
| 2 | pages-3-en | pages-3-en.mp3 | Once the exam begins, check that your exam paper has three pages. If any pages are missing or unclear, raise your hand immediately. |
| 3 | pages-4-en | pages-4-en.mp3 | Once the exam begins, check that your exam paper has four pages. If any pages are missing or unclear, raise your hand immediately. |

## en-15.mp3

American English · Peter · voice ID 147 · 416 input characters

~~~text
Once the exam begins, check that your exam paper has five pages. If any pages are missing or unclear, raise your hand immediately.
((⏱️=4000))
Once the exam begins, check that your exam paper has six pages. If any pages are missing or unclear, raise your hand immediately.
((⏱️=4000))
Once the exam begins, check that your exam paper has seven pages. If any pages are missing or unclear, raise your hand immediately.
~~~

| Order | Asset ID | Expected filename | Exact spoken text |
| --- | --- | --- | --- |
| 1 | pages-5-en | pages-5-en.mp3 | Once the exam begins, check that your exam paper has five pages. If any pages are missing or unclear, raise your hand immediately. |
| 2 | pages-6-en | pages-6-en.mp3 | Once the exam begins, check that your exam paper has six pages. If any pages are missing or unclear, raise your hand immediately. |
| 3 | pages-7-en | pages-7-en.mp3 | Once the exam begins, check that your exam paper has seven pages. If any pages are missing or unclear, raise your hand immediately. |

## en-16.mp3

American English · Peter · voice ID 147 · 416 input characters

~~~text
Once the exam begins, check that your exam paper has eight pages. If any pages are missing or unclear, raise your hand immediately.
((⏱️=4000))
Once the exam begins, check that your exam paper has nine pages. If any pages are missing or unclear, raise your hand immediately.
((⏱️=4000))
Once the exam begins, check that your exam paper has ten pages. If any pages are missing or unclear, raise your hand immediately.
~~~

| Order | Asset ID | Expected filename | Exact spoken text |
| --- | --- | --- | --- |
| 1 | pages-8-en | pages-8-en.mp3 | Once the exam begins, check that your exam paper has eight pages. If any pages are missing or unclear, raise your hand immediately. |
| 2 | pages-9-en | pages-9-en.mp3 | Once the exam begins, check that your exam paper has nine pages. If any pages are missing or unclear, raise your hand immediately. |
| 3 | pages-10-en | pages-10-en.mp3 | Once the exam begins, check that your exam paper has ten pages. If any pages are missing or unclear, raise your hand immediately. |

## en-17.mp3

American English · Peter · voice ID 147 · 424 input characters

~~~text
Once the exam begins, check that your exam paper has eleven pages. If any pages are missing or unclear, raise your hand immediately.
((⏱️=4000))
Once the exam begins, check that your exam paper has twelve pages. If any pages are missing or unclear, raise your hand immediately.
((⏱️=4000))
Once the exam begins, check that your exam paper has thirteen pages. If any pages are missing or unclear, raise your hand immediately.
~~~

| Order | Asset ID | Expected filename | Exact spoken text |
| --- | --- | --- | --- |
| 1 | pages-11-en | pages-11-en.mp3 | Once the exam begins, check that your exam paper has eleven pages. If any pages are missing or unclear, raise your hand immediately. |
| 2 | pages-12-en | pages-12-en.mp3 | Once the exam begins, check that your exam paper has twelve pages. If any pages are missing or unclear, raise your hand immediately. |
| 3 | pages-13-en | pages-13-en.mp3 | Once the exam begins, check that your exam paper has thirteen pages. If any pages are missing or unclear, raise your hand immediately. |

## en-18.mp3

American English · Peter · voice ID 147 · 426 input characters

~~~text
Once the exam begins, check that your exam paper has fourteen pages. If any pages are missing or unclear, raise your hand immediately.
((⏱️=4000))
Once the exam begins, check that your exam paper has fifteen pages. If any pages are missing or unclear, raise your hand immediately.
((⏱️=4000))
Once the exam begins, check that your exam paper has sixteen pages. If any pages are missing or unclear, raise your hand immediately.
~~~

| Order | Asset ID | Expected filename | Exact spoken text |
| --- | --- | --- | --- |
| 1 | pages-14-en | pages-14-en.mp3 | Once the exam begins, check that your exam paper has fourteen pages. If any pages are missing or unclear, raise your hand immediately. |
| 2 | pages-15-en | pages-15-en.mp3 | Once the exam begins, check that your exam paper has fifteen pages. If any pages are missing or unclear, raise your hand immediately. |
| 3 | pages-16-en | pages-16-en.mp3 | Once the exam begins, check that your exam paper has sixteen pages. If any pages are missing or unclear, raise your hand immediately. |

## en-19.mp3

American English · Peter · voice ID 147 · 180 input characters

~~~text
You may hand in your paper and leave only after the first forty minutes. During the final ten minutes, you must remain seated until all exam papers have been collected and counted.
~~~

| Order | Asset ID | Expected filename | Exact spoken text |
| --- | --- | --- | --- |
| 1 | leave-en | leave-en.mp3 | You may hand in your paper and leave only after the first forty minutes. During the final ten minutes, you must remain seated until all exam papers have been collected and counted. |
