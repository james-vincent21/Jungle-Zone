import mongoose from 'mongoose';

const reviewSchema = new mongoose.Schema({
    sitter: { type: mongoose.Schema.Types.ObjectId, ref: "baby-sitter-auth", required: true },
    parent: { type: mongoose.Schema.Types.ObjectId, ref: "Parent", required: true },
    rating: { type: Number, required: true },
    review: { type: String },
    job: { type: mongoose.Schema.Types.ObjectId, ref: "CleaningJob", default: null },
}, { timestamps: true });

reviewSchema.index({ sitter: 1, parent: 1, job: 1 }, { unique: true, partialFilterExpression: { job: { $type: "objectId" } } });

export default mongoose.modelNames.Review || mongoose.model('Review', reviewSchema);
