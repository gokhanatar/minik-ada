# ADR 0009 - İP-23 sesli yönlendirme: kayıtlı klip yok

Durum: kabul. Kapsam: `apps/game/src/features/tutorial`, docs/61 §3.2.

Tasarım (docs/61 §3.2 basamak 2) kısa kayıtlı ses öngörüyordu; depoda kayıtlı klip yok (adım içeriğindeki `voice.*` anahtarları boş referanstır) ve 1.0 yalnızca sentez ses kullanır. Köşedeki hoparlör düğmesi `settings.voiceGuide` anahtarını çeviriyordu ama hiçbir ses çalmıyordu ("çalışmayan düğme yok" ilkesine aykırı).

Karar: düğme kalır ve sentez ses işaretiyle gerçek bir adım ipucu sesi çalar.

1. Düğme açılınca anında `char.murmur` (mırıltı) çalar: düğmenin işe yaradığı duyulur.
2. Açıkken her yeni adım başında `char.murmur`; karakter işaret ettiğinde (14. sn basamağı) `char.exclaim` çalar. Cümle yoktur (K18); ses yalnızca "buraya bak" işaretidir.
3. Düğme yalnızca çekirdek öğretici sırasında görünür (kısa öğretici kararı); bağlamsal ipuçları ayar açıksa aynı işaretleri çalar.

Kayıtlı klip eklenirse `voice` alanı klip kimliğine bağlanır; bu karar sentez işaretini yedek olarak bırakır. Değişiklik yok: ayar anahtarı ve kayıt şeması aynı.
