import mongoose from 'mongoose';

export const ROUTE_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'ALL'];

const routeSchema = new mongoose.Schema(
  {
    tenant: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true, index: true },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    pathPrefix: { type: String, required: true, trim: true },
    methods: {
      type: [String],
      enum: ROUTE_METHODS,
      default: ['ALL'],
      validate: {
        validator: (value) => Array.isArray(value) && value.length > 0,
        message: 'At least one method is required',
      },
    },
    stripPrefix: { type: Boolean, default: true },
    status: { type: String, enum: ['active', 'disabled'], default: 'active', index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

routeSchema.index({ tenant: 1, pathPrefix: 1 });

export const Route = mongoose.model('Route', routeSchema);
