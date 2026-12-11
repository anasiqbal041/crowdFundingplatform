import mongoose from "mongoose"; 

const articleSchema = new mongoose.Schema({
  article_id: {
    type: String,
    required: true,
    unique: true,
    trim: true,
  },
  likes: { type: [String], default: [] },
  likes_count: { type: Number, default: 0 },
  comments_count: { type: Number, default: 0 },
  replies_count: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now },
});

export const Article =
  mongoose.models.Article || mongoose.model("Article", articleSchema);
