import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-analytics.js";

export const firebaseConfig = {
  apiKey: "AIzaSyBA8wy1m9R52ZFPtRFnQ5X32NsMS-4rOr0",
  authDomain: "death-race-x.firebaseapp.com",
  projectId: "death-race-x",
  storageBucket: "death-race-x.firebasestorage.app",
  messagingSenderId: "277337585542",
  appId: "1:277337585542:web:3d1c876a91a06203701e07",
  measurementId: "G-YPE29J833F"
};

export const app = initializeApp(firebaseConfig);
export const analytics = getAnalytics(app);
