import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.0/firebase-app.js";
import {
  getFirestore, doc, getDoc, updateDoc, arrayUnion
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
const postContainer = document.getElementById("single-post");

const urlParams = new URLSearchParams(window.location.search);
const postId = urlParams.get("id");

let currentUser = null;
let postOwnerId = null;

onAuthStateChanged(auth, (user) => {
  currentUser = user;
  if (user && postId) loadPost();
});

async function loadPost() {
  const postRef = doc(db, "posts", postId);
  const postSnap = await getDoc(postRef);
  if (!postSnap.exists()) {
    postContainer.innerHTML = "<p>Gönderi bulunamadı.</p>";
    return;
  }

  const data = postSnap.data();
  postOwnerId = data.userId;

  const ratings = data.ratings || [];
  const avgRating = ratings.length ? (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1) : "0.0";
  const commentCount = (data.comments || []).length;

  const userRef = doc(db, "users", data.userId);
  const userSnap = await getDoc(userRef);
  const userData = userSnap.exists() ? userSnap.data() : {};
  const username = userData.username || "Kullanıcı";
  const avatar = userData.profileImage || "https://www.gravatar.com/avatar?d=mp";

  const postEl = document.createElement("div");
  postEl.classList.add("memory-card");
  postEl.innerHTML = `
    <div class="memory-card-header">
      <a href="user-profile.html?uid=${data.userId}" class="profile-link">
        <img src="${avatar}" class="avatar">
        <span class="username">${username}</span>
      </a>
    </div>
    <h3>${data.title}</h3>
    <p>${data.content}</p>
    <p class="category">Kategori: ${data.category}</p>
    ${data.video ? `<p><a href="${data.video}" target="_blank">🎥 Video</a></p>` : ""}
    <div class="star-rating">
      ${[1, 2, 3, 4, 5].map(n => {
        const filled = ratings.length && Math.round(avgRating) >= n;
        return `<span class="star">${filled ? "★" : "☆"}</span>`;
      }).join("")}
      <span class="avg-rating">(${avgRating})</span>
    </div>
    <span class="like-count">${data.likes || 0} beğeni</span>
    <span class="comment-count">${commentCount} yorum</span>
    <div class="comment-section">
      <textarea class="comment-input" placeholder="Yorum yaz..."></textarea>
      <button class="send-comment-btn">Gönder</button>
      <div class="comment-list">
        ${await renderComments(data.comments || [])}
      </div>
    </div>
    <div class="post-footer">
      <span class="post-date">${new Date(data.timestamp?.toDate?.() || data.timestamp).toLocaleDateString("tr-TR")}</span>
    </div>
  `;
  postContainer.innerHTML = "";
  postContainer.appendChild(postEl);
}

async function renderComments(comments) {
  let html = "";
  for (let i = 0; i < comments.length; i++) {
    const c = comments[i];
    const commenterRef = doc(db, "users", c.userId);
    const commenterSnap = await getDoc(commenterRef);
    const commenterData = commenterSnap.exists() ? commenterSnap.data() : {};
    const isFollowing = (commenterData.followers || []).includes(currentUser.uid);

    html += `
      <div class="comment-item">
        <div class="comment-header">
          <a href="user-profile.html?uid=${c.userId}" class="profile-link">
            <img src="${c.profileImage || 'https://www.gravatar.com/avatar?d=mp'}" class="avatar small">
            <strong>${c.username}</strong>
          </a>
          ${c.userId !== currentUser.uid && !isFollowing ? `<div class="follow-badge">➕ Takip Et</div>` : ""}
        </div>
        <p>${c.text}</p>
        <div class="reply-section">
          <textarea class="reply-input" placeholder="Yanıt yaz..."></textarea>
          <button class="send-reply-btn" data-index="${i}">Yanıtla</button>
          <div class="reply-list">
            ${(c.replies || []).map((r, j) => `
              <div class="reply-item">
                <a href="user-profile.html?uid=${r.userId}" class="profile-link">
                  <img src="${r.profileImage || 'https://www.gravatar.com/avatar?d=mp'}" class="avatar tiny">
                  <strong>${r.username}</strong>
                </a>
                <span>${r.text}</span>
                ${(r.userId === currentUser.uid || postOwnerId === currentUser.uid)
                  ? `<button class="delete-reply-btn" data-commentindex="${i}" data-replyindex="${j}">🗑 Bu Yanıtı Sil</button>`
                  : ""}
              </div>
            `).join("")}
          </div>
        </div>
        ${(c.userId === currentUser.uid || postOwnerId === currentUser.uid)
          ? `<button class="delete-comment-btn" data-index="${i}">🗑 Bu Yorumu Sil</button>`
          : ""}
      </div>
    `;
  }
  return html;
}document.addEventListener("click", async (e) => {
  if (!currentUser || !postId) return;

  const postRef = doc(db, "posts", postId);
  const postSnap = await getDoc(postRef);
  const postData = postSnap.data();
  const comments = postData.comments || [];

  // 💬 Yorum gönder
  if (e.target.classList.contains("send-comment-btn")) {
    const input = document.querySelector(".comment-input");
    const text = input.value.trim();
    if (!text) return;

    const userRef = doc(db, "users", currentUser.uid);
    const userSnap = await getDoc(userRef);
    const userData = userSnap.exists() ? userSnap.data() : {};

    const newComment = {
      userId: currentUser.uid,
      username: userData.username || "Kullanıcı",
      profileImage: userData.profileImage || "https://www.gravatar.com/avatar?d=mp",
      text,
      timestamp: new Date(),
      likes: 0,
      likedBy: [],
      replies: []
    };

    await updateDoc(postRef, { comments: [...comments, newComment] });
    input.value = "";
    loadPost();
  }

  // 🗑 Yorum sil
  if (e.target.classList.contains("delete-comment-btn")) {
    const index = parseInt(e.target.dataset.index);
    comments.splice(index, 1);
    await updateDoc(postRef, { comments });
    loadPost();
  }

  // 💬 Yanıt gönder
  if (e.target.classList.contains("send-reply-btn")) {
    const index = parseInt(e.target.dataset.index);
    const input = e.target.closest(".reply-section").querySelector(".reply-input");
    const text = input.value.trim();
    if (!text) return;

    const userRef = doc(db, "users", currentUser.uid);
    const userSnap = await getDoc(userRef);
    const userData = userSnap.exists() ? userSnap.data() : {};

    const reply = {
      userId: currentUser.uid,
      username: userData.username || currentUser.displayName || currentUser.email.split("@")[0],
      profileImage: userData.profileImage || currentUser.photoURL || "https://www.gravatar.com/avatar?d=mp",
      text,
      timestamp: new Date()
    };

    comments[index].replies = [...(comments[index].replies || []), reply];
    await updateDoc(postRef, { comments });
    input.value = "";
    loadPost();
  }

  // 🗑 Yanıt sil
  if (e.target.classList.contains("delete-reply-btn")) {
    const commentIndex = parseInt(e.target.dataset.commentindex);
    const replyIndex = parseInt(e.target.dataset.replyindex);
    const replies = comments[commentIndex].replies || [];

    replies.splice(replyIndex, 1);
    comments[commentIndex].replies = replies;

    await updateDoc(postRef, { comments });
    loadPost();
  }

  // 👤 Takip Et
  if (e.target.classList.contains("follow-badge")) {
    const commentItem = e.target.closest(".comment-item");
    const profileLink = commentItem.querySelector(".profile-link");
    const targetUid = profileLink?.getAttribute("href")?.split("uid=")[1];
    if (!targetUid || targetUid === currentUser.uid) return;

    const targetRef = doc(db, "users", targetUid);
    const targetSnap = await getDoc(targetRef);
    const targetData = targetSnap.exists() ? targetSnap.data() : {};
    const isFollowing = (targetData.followers || []).includes(currentUser.uid);

    if (!isFollowing) {
      await updateDoc(targetRef, {
        followers: arrayUnion(currentUser.uid)
      });
      e.target.textContent = "✔️ Takiptesin";
      e.target.classList.add("following");
    }
  }
});