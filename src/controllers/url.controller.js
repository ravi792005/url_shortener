const Url = require("../models/url.model");
const generateCode = require("../utils/generateCode");

function getBaseUrl(req) {
  if (process.env.BASE_URL) return process.env.BASE_URL;

  const protocol = req.headers["x-forwarded-proto"] || req.protocol || "http";
  return `${protocol}://${req.get("host")}`;
}

exports.shortenUrl = async (req, res) => {
  try {
    const { originalUrl, expiresInMinutes, customCode } = req.body;

    if (!originalUrl) {
      return res.status(400).json({ message: "Original URL required" });
    }

    let shortCode;
    if (customCode) {
      const exists = await Url.findOne({ shortCode: customCode });
      if (exists) {
        return res.status(409).json({ message: "Custom code already in use" });
      }
      shortCode = customCode;
    } else {
      shortCode = generateCode();
    }

    if (!customCode) {
      const existing = await Url.findOne({ originalUrl });
      if (existing) {
        const baseUrl = getBaseUrl(req);
        return res.json({
          shortUrl: `${baseUrl}/${existing.shortCode}`,
          expiresAt: existing.expiresAt,
        });
      }
    }

    let expiresAt = null;
    if (expiresInMinutes) {
      expiresAt = new Date(Date.now() + Number(expiresInMinutes) * 60000);
    }

    const newUrl = new Url({
      originalUrl,
      shortCode,
      expiresAt,
    });

    await newUrl.save();

    const baseUrl = getBaseUrl(req);
    res.status(201).json({
      shortUrl: `${baseUrl}/${shortCode}`,
      expiresAt,
    });
  } catch (error) {
    console.error("[Shorten Error]", error.message, error.stack);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

exports.getQrCode = async (req, res) => {
  try {
    const url = await Url.findOne({ shortCode: req.params.code });

    if (!url || !url.qrImage) {
      return res.status(404).json({ message: "QR code not found" });
    }

    if (url.expiresAt && url.expiresAt < new Date()) {
      return res.status(410).json({ message: "QR code expired" });
    }

    res.setHeader("Content-Type", "image/png");
    res.setHeader("Content-Disposition", `attachment; filename="${url.shortCode}.png"`);
    res.send(url.qrImage);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};

exports.redirectUrl = async (req, res) => {
  try {
    const url = await Url.findOne({ shortCode: req.params.code });

    if (!url) {
      return res.status(404).json({ message: "URL not found" });
    }

    if (url.expiresAt && url.expiresAt < new Date()) {
      return res.status(410).json({ message: "URL expired" });
    }

    url.clicks++;
    await url.save();

    res.redirect(url.originalUrl);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};
