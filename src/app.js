require("dotenv").config();
const express = require("express");
const cors = require("cors");

const urlRoutes = require("./routes/url.routes");

const app = express();
app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ limit: "10mb", extended: true }));

app.use("/", urlRoutes);
app.use(express.static("public"));

module.exports = app;