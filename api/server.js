// server.js - simplest working Arabic → Twitch login resolver for Nightbot
const express = require("express");
const axios = require("axios");
const qs = require("querystring");

const app = express();

const CLIENT_ID = process.env.TWITCH_CLIENT_ID;
const CLIENT_SECRET = process.env.TWITCH_CLIENT_SECRET;

let appToken = null;
let tokenExpiry = 0;

async function getToken() {
  if (appToken && Date.now() < tokenExpiry) return appToken;

  const url = "https://id.twitch.tv/oauth2/token";
  const data = qs.stringify({
    client_id: CLIENT_ID,
    client_secret: CLIENT_SECRET,
    grant_type: "client_credentials"
  });

  const res = await axios.post(url, data);
  appToken = res.data.access_token;
  tokenExpiry = Date.now() + res.data.expires_in * 1000;
  return appToken;
}

async function searchUser(name) {
  const token = await getToken();

  const res = await axios.get(
    "https://api.twitch.tv/helix/search/channels",
    {
      params: { query: name },
      headers: {
        "Client-ID": CLIENT_ID,
        "Authorization": `Bearer ${token}`
      }
    }
  );

  const list = res.data.data || [];
  const exact = list.find(
    u => u.display_name.toLowerCase() === name.toLowerCase()
  );

  return exact ? exact.broadcaster_login : (list[0]?.broadcaster_login || null);
}

async function getUserInfo(login) {
  const token = await getToken();

  const res = await axios.get(
    "https://api.twitch.tv/helix/users",
    {
      params: { login },
      headers: {
        "Client-ID": CLIENT_ID,
        "Authorization": `Bearer ${token}`
      }
    }
  );

  return res.data.data[0];
}

app.get("/accountage", async (req, res) => {
  try {
    let name = (req.query.name || "").replace(/^@/, "").trim();
    if (!name) return res.send("No username provided.");

    const login = await searchUser(name);
    if (!login) return res.send(`User "${name}" not found.`);

    const info = await getUserInfo(login);
    if (!info) return res.send(`Could not fetch info for @${login}`);

    const created = info.created_at.split("T")[0];

    res.send(`@${login} (${info.display_name}) created their account on ${created}.`);
  } catch (err) {
    console.error(err);
    res.send("Error processing request.");
  }
});

app.listen(3000, () => console.log("Running on port 3000"));
