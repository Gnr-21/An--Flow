import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.0/firebase-app.js";
import {
  getFirestore, collection, getDocs, query, orderBy, doc, getDoc,
  updateDoc, arrayUnion, arrayRemove
} from "https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.7.0/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyC13JBMeMwIABR6xRWzHZ2N6OuR6SZEI4Q",
  authDomain: "aniflow-f9c42.firebaseapp.com",
  projectId: "aniflow-f9c42",
  storageBucket: "aniflow-f9c42.appspot.com",
  messagingSenderId: "319453623171",
  appId: "1:319453623171:web:c6b245c3f2e2851f66fcb6"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

const postsContainer = document.getElementById("postsContainer");
let currentUser = null;

onAuthStateChanged(auth, (user) => {
  currentUser = user;
  if (user) loadPosts();
});

async function addNotification(targetUid, type, sender, postId = "", postTitle = "") {
  if (!targetUid || !sender || targetUid === sender.uid) return;

  const senderRef = doc(db, "users", sender.uid);
  const senderSnap = await getDoc(senderRef);
  const senderData = senderSnap.exists() ? senderSnap.data() : {};
  const senderName = senderData.username || sender.displayName || sender.email || "Bir kullanıcı";
  const title = postTitle || "bir gönderi";

  const messageMap = {
    like: `'${title}' gönderisini beğendi.`,
    comment: `'${title}' gönderisine yorum yaptı.`,
    reply: `'${title}' gönderisindeki yorumunu yanıtladı.`,
    follow: `sizi takip etmeye başladı.`,
    rating: `'${title}' gönderisini oyladı.`
  };

  const notification = {
    senderId: sender.uid,
    senderName,
    type,
    postId,
    postTitle: title,
    message: `${senderName} ${messageMap[type]}`,
    timestamp: new Date(),
    read: false
  };

  const targetRef = doc(db, "users", targetUid);
  try {
    await updateDoc(targetRef, {
      notifications: arrayUnion(notification)
    });
  } catch (err) {
    console.error("Bildirim eklenemedi:", err);
  }
}

async function loadPosts() {
  postsContainer.innerHTML = "";
  const q = query(collection(db, "posts"), orderBy("timestamp", "desc"));
  const querySnapshot = await getDocs(q);

  for (const docSnap of querySnapshot.docs) {
    const data = docSnap.data();
    const postId = docSnap.id;

    const liked = Array.isArray(data.likedBy) && currentUser && data.likedBy.includes(currentUser.uid);
    const likeClass = liked ? "liked" : "";
    const likeIcon = liked ? "❤️" : "♡";
    const commentCount = (data.comments || []).length;
    const ratings = data.ratings || [];
    const avgRating = ratings.length ? (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1) : "0.0";

    const userRef = doc(db, "users", data.userId);
    const userSnap = await getDoc(userRef);
    const userData = userSnap.exists() ? userSnap.data() : {};
    const username = userData.username || "Kullanıcı";
    const avatar = userData.profileImage || "https://www.gravatar.com/avatar?d=mp";
    const isFollowing = (userData.followers || []).includes(currentUser.uid);
    const showFollow = data.userId !== currentUser.uid && !isFollowing;

    const postEl = document.createElement("div");
    postEl.classList.add("memory-card");
    postEl.innerHTML = `
      <div class="memory-card-header">
        <a href="user-profile.html?uid=${data.userId}" class="profile-link">
          <img src="${avatar}" class="avatar">
          <span class="username">${username}</span>
        </a>
        ${showFollow ? `<div class="follow-badge" data-uid="${data.userId}">➕ Takip Et</div>` : ""}
      </div>
      <h3>${data.title}</h3>
      <p>${data.content}</p>
      <p class="category">Kategori: ${data.category}</p>
      ${data.video ? `<p><a href="${data.video}" target="_blank">🎥 Video</a></p>` : ""}
      <div class="star-rating" data-id="${postId}">
        ${[1, 2, 3, 4, 5].map(n => {
          const filled = ratings.length && Math.round(avgRating) >= n;
          return `<span class="star" data-value="${n}">${filled ? "★" : "☆"}</span>`;
        }).join("")}
        <span class="avg-rating">(${avgRating})</span>
      </div>
      <button class="like-btn ${likeClass}" data-id="${postId}">${likeIcon} Beğen</button>
      <span class="like-count">${data.likes || 0} beğeni</span>
      <button class="comment-btn" type="button">💬 Yorum Yap (${commentCount})</button>
      <div class="comment-section" style="display:none;">
        <textarea class="comment-input" placeholder="Yorum yaz..."></textarea>
        <button class="send-comment-btn" data-id="${postId}" data-title="${data.title}" data-targetuid="${data.userId}">Gönder</button>
        <div class="comment-list">
          ${(data.comments || []).map((c, i) => {
            const canDeleteComment = c.userId === currentUser.uid || data.userId === currentUser.uid;
            return `
              <div class="comment-item">
                <div class="comment-header">
                  <a href="user-profile.html?uid=${c.userId}" class="profile-link">
                    <img src="${c.profileImage || 'https://www.gravatar.com/avatar?d=mp'}" class="avatar small">
                    <strong>${c.username}</strong>
                  </a>
                </div>
                <p>${c.text}</p>
                ${canDeleteComment ? `<button class="delete-comment-btn" data-postid="${postId}" data-index="${i}">🗑 Yorumu Sil</button>` : ""}
                <div class="reply-section">
                  <textarea class="reply-input" placeholder="Yanıt yaz..."></textarea>
                  <button class="send-reply-btn" data-postid="${postId}" data-commentindex="${i}" data-targetuid="${c.userId}" data-posttitle="${data.title}">Yanıtla</button>
                  <div class="reply-list">
                    ${(c.replies || []).map((r, j) => {
                      const canDeleteReply = r.userId === currentUser.uid || data.userId === currentUser.uid;
                      return `
                        <div class="reply-item">
                          <a href="user-profile.html?uid=${r.userId}" class="profile-link">
                            <img src="${r.profileImage || 'https://www.gravatar.com/avatar?d=mp'}" class="avatar tiny">
                            <strong>${r.username}</strong>
                          </a>
                          <span>${r.text}</span>
                          ${canDeleteReply ? `<button class="delete-reply-btn" data-postid="${postId}" data-commentindex="${i}" data-replyindex="${j}">🗑 Yanıtı Sil</button>` : ""}
                        </div>
                      `;
                    }).join("")}
                  </div>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      </div>
      <div class="post-footer">
        <span class="post-date">${new Date(data.timestamp?.toDate?.() || data.timestamp).toLocaleDateString("tr-TR")}</span>
      </div>
    `;
    postsContainer.appendChild(postEl);
  }
}document.addEventListener("click", async (e) => {
  const user = auth.currentUser;
  if (!user) return;

  // Beğeni
  if (e.target.classList.contains("like-btn")) {
    const postId = e.target.dataset.id;
    const postRef = doc(db, "posts", postId);
    const postSnap = await getDoc(postRef);
    const postData = postSnap.data();
    const liked = postData.likedBy?.includes(user.uid);
    const newLikes = liked ? postData.likes - 1 : postData.likes + 1;

    await updateDoc(postRef, {
      likes: newLikes,
      likedBy: liked ? arrayRemove(user.uid) : arrayUnion(user.uid)
    });

    if (!liked) {
      await addNotification(postData.userId, "like", user, postId, postData.title);
    }

    loadPosts();
  }

  // Yorum kutusu aç/kapat
  if (e.target.classList.contains("comment-btn")) {
    const section = e.target.closest(".memory-card").querySelector(".comment-section");
    section.style.display = section.style.display === "none" ? "block" : "none";
  }

  // Yorum gönder
  if (e.target.classList.contains("send-comment-btn")) {
    const postId = e.target.dataset.id;
    const postTitle = e.target.dataset.title;
    const targetUid = e.target.dataset.targetuid;
    const input = e.target.closest(".comment-section").querySelector(".comment-input");
    const text = input.value.trim();
    if (!text || !postId) return;

    const userDocRef = doc(db, "users", user.uid);
    const userDocSnap = await getDoc(userDocRef);
    const userData = userDocSnap.exists() ? userDocSnap.data() : {};

    const postRef = doc(db, "posts", postId);
    const postSnap = await getDoc(postRef);
    const postData = postSnap.data();

    const newComment = {
      userId: user.uid,
      username: userData.username || "Kullanıcı",
      profileImage: userData.profileImage || "https://www.gravatar.com/avatar?d=mp",
      text,
      timestamp: new Date(),
      likes: 0,
      likedBy: [],
      replies: []
    };

    const updatedComments = [...(postData.comments || []), newComment];
    await updateDoc(postRef, { comments: updatedComments });
    await addNotification(targetUid, "comment", user, postId, postTitle);
    input.value = "";
    loadPosts();
  }

  // Yanıt gönder
  if (e.target.classList.contains("send-reply-btn")) {
    const postId = e.target.dataset.postid;
    const commentIndex = parseInt(e.target.dataset.commentindex);
    const targetUid = e.target.dataset.targetuid;
    const postTitle = e.target.dataset.posttitle;
    const input = e.target.closest(".reply-section").querySelector(".reply-input");
    const text = input.value.trim();
    if (!text || !postId || isNaN(commentIndex)) return;

    const userDocRef = doc(db, "users", user.uid);
    const userDocSnap = await getDoc(userDocRef);
    const userData = userDocSnap.exists() ? userDocSnap.data() : {};

    const reply = {
      userId: user.uid,
      username: userData.username || user.displayName || user.email.split("@")[0],
      profileImage: userData.profileImage || user.photoURL || "https://www.gravatar.com/avatar?d=mp",
      text,
      timestamp: new Date()
    };

    const postRef = doc(db, "posts", postId);
    const postSnap = await getDoc(postRef);
    const postData = postSnap.data();
    const comments = postData.comments || [];

    comments[commentIndex].replies = [...(comments[commentIndex].replies || []), reply];
    await updateDoc(postRef, { comments });

    await addNotification(targetUid, "reply", user, postId, postTitle);

    input.value = "";
    loadPosts();
  }

  // Yorum sil
  if (e.target.classList.contains("delete-comment-btn")) {
    const postId = e.target.dataset.postid;
    const index = parseInt(e.target.dataset.index);
    if (!postId || isNaN(index)) return;

    const postRef = doc(db, "posts", postId);
    const postSnap = await getDoc(postRef);
    const postData = postSnap.data();
    const comments = postData.comments || [];

    comments.splice(index, 1);
    await updateDoc(postRef, { comments });
    loadPosts();
  }

  // Yanıt sil
  if (e.target.classList.contains("delete-reply-btn")) {
    const postId = e.target.dataset.postid;
    const commentIndex = parseInt(e.target.dataset.commentindex);
    const replyIndex = parseInt(e.target.dataset.replyindex);
    if (!postId || isNaN(commentIndex) || isNaN(replyIndex)) return;

    const postRef = doc(db, "posts", postId);
    const postSnap = await getDoc(postRef);
    const postData = postSnap.data();
    const comments = postData.comments || [];

    const replies = comments[commentIndex].replies || [];
    replies.splice(replyIndex, 1);
    comments[commentIndex].replies = replies;

    await updateDoc(postRef, { comments });
    loadPosts();
  }

  // Takip Et / Takibi Bırak
  if (e.target.classList.contains("follow-badge")) {
    const targetUid = e.target.dataset.uid;
    if (!targetUid || targetUid === user.uid) return;

    const targetRef = doc(db, "users", targetUid);
    const targetSnap = await getDoc(targetRef);
    const targetData = targetSnap.exists() ? targetSnap.data() : {};
    const isFollowing = (targetData.followers || []).includes(user.uid);

    await updateDoc(targetRef, {
      followers: isFollowing ? arrayRemove(user.uid) : arrayUnion(user.uid)
    });

    if (!isFollowing) {
      await addNotification(targetUid, "follow", user);
    }

    e.target.textContent = isFollowing ? "➕ Takip Et" : "✔️ Takiptesin";
    e.target.classList.toggle("following", !isFollowing);
  }

  // Değerlendirme yıldızı
  if (e.target.classList.contains("star")) {
    const postId = e.target.closest(".star-rating")?.dataset.id;
    const rating = parseInt(e.target.dataset.value);
    if (!rating || rating < 1 || rating > 5 || !postId) return;

    const postRef = doc(db, "posts", postId);
    await updateDoc(postRef, {
      ratings: arrayUnion(rating)
    });

    const postSnap = await getDoc(postRef);
    const postData = postSnap.data();
    await addNotification(postData.userId, "rating", user, postId, postData.title);
    loadPosts();
  }
});

