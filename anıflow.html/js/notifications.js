import {
  getFirestore, doc, getDoc, updateDoc
} from "https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.7.0/firebase-auth.js";

const db = getFirestore();
const auth = getAuth();

const notifTab = document.getElementById("notif-tab");
const notifBox = document.getElementById("notif-box");
const notifCount = document.getElementById("notif-count");
const notifContent = document.getElementById("notificationContent");

// ✖ butonunu dinle
notifBox.addEventListener("click", (e) => {
  if (e.target.id === "closeNotificationBtn") {
    notifBox.style.display = "none";
  }
});

// 🔔 Paneli aç/kapat
notifTab.addEventListener("click", (e) => {
  e.stopPropagation();
  const isVisible = notifBox.style.display === "block";
  notifBox.style.display = isVisible ? "none" : "block";
  if (!isVisible) loadNotifications(true); // panel açıldığında içerik yükle
});

// 🖱 Boş alana tıklanınca paneli kapat
document.addEventListener("click", (e) => {
  const isInsidePanel = notifBox.contains(e.target);
  const isNotifTab = notifTab.contains(e.target);
  if (!isInsidePanel && !isNotifTab) {
    notifBox.style.display = "none";
  }
});

// 📦 Bildirimleri Firebase'den yükle
function loadNotifications(showContent = false) {
  onAuthStateChanged(auth, async (user) => {
    if (!user) return;

    const userRef = doc(db, "users", user.uid);
    const userSnap = await getDoc(userRef);
    const data = userSnap.exists() ? userSnap.data() : {};
    const notifications = (data.notifications || []).sort((a, b) => {
      const ta = a.timestamp?.seconds || 0;
      const tb = b.timestamp?.seconds || 0;
      return tb - ta;
    });

    const unreadCount = notifications.filter(n => !n.read).length;
    notifCount.textContent = unreadCount;

    if (!showContent) return;

    notifContent.innerHTML = `
      <button id="markAllRead">Tümünü Okundu Yap</button>
      <div class="notif-list">
        ${notifications.map(n => {
          const senderName = n.senderName || "Bir kullanıcı";
          const message = n.message || "Yeni bildirim";
          const readClass = n.read ? "read" : "unread";
          const time = n.timestamp?.seconds ? new Date(n.timestamp.seconds * 1000).toLocaleString("tr-TR") : "";
          const postLink = n.postId ? `post.html?id=${n.postId}` : "#";
          return `
            <a href="${postLink}" class="notif-item ${readClass}">
              <img src="https://www.gravatar.com/avatar?d=mp" class="avatar tiny">
              <div class="notif-text">
                <strong>${senderName}</strong>: ${message}
                <div class="timestamp">${time}</div>
              </div>
            </a>
          `;
        }).join("")}
      </div>
    `;

    document.getElementById("markAllRead").addEventListener("click", async () => {
      const updated = notifications.map(n => ({ ...n, read: true }));
      await updateDoc(userRef, { notifications: updated });
      location.reload();
    });
  });
}

// 🚀 Sayfa yüklendiğinde sadece sayacı güncelle
loadNotifications(false);