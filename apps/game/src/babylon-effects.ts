/**
 * Babylon yan etkili modüller (docs/37 §3.12: ilk paket <= 1,5 MB).
 *
 * `@babylonjs/core` kök içe aktarımı bütün motoru pakete katardı (10 MB). Artık alt yol içe aktarımı
 * kullanıyoruz; bu yüzden yan etkiyle kaydolan parçalar (gölgelendirici kayıtları, sahne bileşenleri,
 * motor uzantıları) burada AÇIKÇA listelenir. Yeni bir özellik "kayıtsız gölgelendirici/uzantı" hatası
 * verirse ilgili modül buraya eklenir.
 */
import "@babylonjs/core/Shaders/postprocess.vertex.js";
import "@babylonjs/core/Shaders/pass.fragment.js";
