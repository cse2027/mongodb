import { google } from "googleapis";
import formidable from "formidable";
import fs from "fs";
import path from "path";

export const config = {
  api: { bodyParser: false },
};

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).send("Method Not Allowed");
  }

  const form = formidable({ multiples: false });
  const [fields, files] = await form.parse(req);

  const file = files.pdf?.[0];
  if (!file) return res.status(400).send("❌ No file uploaded");

  const filename = file.originalFilename;
  const pattern = /^[0-9A-Za-z]+_[A-Za-z]+_[0-9]{4}\.pdf$/;
  if (!pattern.test(filename)) {
    return res.status(400).send("❌ Invalid name format (roll_subject_year.pdf)");
  }

  try {
    // Authorize Google Drive
    const credentials = JSON.parse(process.env.GOOGLE_CREDENTIALS);
    const token = JSON.parse(process.env.GOOGLE_TOKEN);

    const { client_id, client_secret, redirect_uris } = credentials.installed;
    const oAuth2Client = new google.auth.OAuth2(
      client_id,
      client_secret,
      redirect_uris[0]
    );
    oAuth2Client.setCredentials(token);

    const drive = google.drive({ version: "v3", auth: oAuth2Client });

    // Upload to Google Drive
    const response = await drive.files.create({
      requestBody: {
        name: filename,
        mimeType: "application/pdf",
        parents: [process.env.GOOGLE_FOLDER_ID],
      },
      media: {
        mimeType: "application/pdf",
        body: fs.createReadStream(file.filepath),
      },
    });

    res.status(200).send(`✅ Uploaded! File ID: ${response.data.id}`);
  } catch (error) {
    console.error(error);
    res.status(500).send("❌ Error uploading to Drive");
  }
}
