# Glossary for Japanese and Hindi

How the site's financial vocabulary is translated. Keep these choices when adding texts, so a reviewer
only has to check a term once.

How the translation works: French and English stay in the components (`tx("English", "Français")`).
Japanese and Hindi live in `locales/ja.ts` and `locales/hi.ts`, keyed by the exact English text.
A text missing from a dictionary shows in English. Ticker symbols, plan names (Freemium, Premium, Pro),
brand names and index names are never translated.

Tone: Japanese uses polite です/ます; Hindi uses the formal आप. Hindi keeps the English financial term,
written in Devanagari, wherever Indian investors and brokers use it (रिटर्न, पोर्टफोलियो, ETF...).

| English | Japanese | Hindi |
|---|---|---|
| Backtest | バックテスト | बैकटेस्ट |
| Portfolio | ポートフォリオ | पोर्टफोलियो |
| Asset allocation | 資産配分 | एसेट एलोकेशन |
| Tactical allocation | 戦術的資産配分 | टैक्टिकल एलोकेशन |
| Rebalancing | リバランス | रीबैलेंसिंग |
| Maximum drawdown | 最大ドローダウン | अधिकतम ड्रॉडाउन |
| Recovery time | 回復期間 | रिकवरी समय |
| Volatility | ボラティリティ | वोलैटिलिटी |
| Standard deviation | 標準偏差 | मानक विचलन |
| Sharpe ratio | シャープレシオ | शार्प रेशियो |
| Sortino ratio | ソルティノレシオ | सॉर्टिनो रेशियो |
| CAGR | 年平均成長率（CAGR） | चक्रवृद्धि वार्षिक वृद्धि दर (CAGR) |
| Annualized return | 年率リターン | वार्षिक रिटर्न |
| Correlation | 相関 | सहसंबंध |
| Beta / alpha | ベータ / アルファ | बीटा / अल्फ़ा |
| Sequence risk | シークエンス・リスク | सीक्वेंस जोखिम |
| Overfitting | 過剰適合（オーバーフィッティング） | ओवरफ़िटिंग |
| Monte Carlo simulation | モンテカルロ・シミュレーション | मोंटे कार्लो सिमुलेशन |
| Momentum / dual momentum | モメンタム / デュアルモメンタム | मोमेंटम / ड्यूल मोमेंटम |
| Relative strength | 相対的強さ | रिलेटिव स्ट्रेंथ |
| Moving average | 移動平均 | मूविंग एवरेज |
| Efficient frontier | 効率的フロンティア | एफ़िशिएंट फ़्रंटियर |
| Risk parity | リスクパリティ | रिस्क पैरिटी |
| Walk-forward | ウォークフォワード | वॉक-फ़ॉरवर्ड |
| Fees / broker fees | 手数料 / 売買手数料 | फ़ीस / ब्रोकर फ़ीस |
| Dividend | 配当 | डिविडेंड |
| Inflation | インフレ | मुद्रास्फीति |
| Contributions / withdrawals | 積立 / 引き出し | योगदान / निकासी |
| Paper trading | 仮想取引 | पेपर ट्रेडिंग |
| Accumulating / distributing | 再投資型 / 分配型 | एक्युमुलेटिंग / डिस्ट्रिब्यूटिंग |
| Replication (physical / synthetic) | 複製（現物 / 合成） | रेप्लिकेशन (फ़िज़िकल / सिंथेटिक) |
| Tracking difference | トラッキング・ディファレンス | ट्रैकिंग डिफ़रेंस |
| Stablecoin | ステーブルコイン | स्टेबलकॉइन |
| Dark pool | ダークプール | डार्क पूल |

To review before relying on them commercially: the legal texts (disclaimers, privacy, pricing FAQ) and
the sentences built from fragments in `components/backtest/ResultInsights.tsx`, whose word order follows
English.
