export const sampleSnippets = [
  {
    id: "express-orders",
    label: "Express.js — Orders & Auth API",
    framework: "express",
    fileName: "ordersController.js",
    apiTitle: "Order Management API",
    baseUrl: "http://localhost:4000",
    code: `const express = require('express');
const router = express.Router();
const db = require('../db');
const { requireAuth, requireAdmin } = require('../middleware/auth');

// List orders with optional status filter & pagination
router.get('/api/v1/orders', requireAuth, async (req, res) => {
  const { status, page = 1, limit = 20 } = req.query;
  const orders = await db.orders.findMany({ status, page, limit, userId: req.user.id });
  res.status(200).json({ data: orders, page: Number(page) });
});

// Get single order by ID
router.get('/api/v1/orders/:orderId', requireAuth, async (req, res) => {
  const order = await db.orders.findById(req.params.orderId);
  if (!order) {
    return res.status(404).json({ error: 'Order not found' });
  }
  res.json(order);
});

// Create a new order (intentionally missing validation & try/catch for demo review)
router.post('/api/v1/orders', requireAuth, async (req, res) => {
  const { customerEmail, items, shippingAddress, couponCode } = req.body;
  const total = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  const created = await db.orders.create({
    customerEmail,
    items,
    shippingAddress,
    couponCode,
    total,
    userId: req.user.id,
  });
  res.status(201).json(created);
});

// Admin-only status update
router.patch('/api/v1/orders/:orderId/status', requireAuth, requireAdmin, async (req, res) => {
  const { status, trackingNumber } = req.body;
  const updated = await db.orders.updateStatus(req.params.orderId, status, trackingNumber);
  res.json(updated);
});

// Cancel/Delete order
router.delete('/api/v1/orders/:orderId', requireAuth, async (req, res) => {
  await db.orders.delete(req.params.orderId);
  res.status(204).send();
});

module.exports = router;`,
  },
  {
    id: "fastapi-tasks",
    label: "FastAPI — Projects & Tasks API",
    framework: "fastapi",
    fileName: "tasks_router.py",
    apiTitle: "TaskFlow Service API",
    baseUrl: "http://localhost:8000",
    code: `from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from typing import Optional

router = APIRouter(prefix="/api/v1/tasks", tags=["Tasks"])

class TaskCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=120)
    description: Optional[str] = None
    priority: str = "medium"
    assignee_email: str

class TaskUpdate(BaseModel):
    status: str
    due_date: Optional[str] = None

@router.get("/")
async def list_tasks(
    status: Optional[str] = Query(None),
    priority: Optional[str] = Query(None),
    current_user = Depends(get_current_user),
):
    return await task_repo.list_all(user_id=current_user.id, status=status, priority=priority)

@router.get("/{task_id}")
async def get_task(task_id: str, current_user = Depends(get_current_user)):
    task = await task_repo.get_by_id(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    return task

@router.post("/", status_code=201)
async def create_task(payload: TaskCreate, current_user = Depends(get_current_user)):
    return await task_repo.create(payload.model_dump(), owner_id=current_user.id)

@router.put("/{task_id}")
async def update_task(task_id: str, payload: TaskUpdate, current_user = Depends(get_current_user)):
    return await task_repo.update(task_id, payload.model_dump())

@router.delete("/{task_id}", status_code=204)
async def delete_task(task_id: str, current_user = Depends(require_admin)):
    await task_repo.delete(task_id)
    return None`,
  },
  {
    id: "flask-payments",
    label: "Flask — Billing & Webhooks API",
    framework: "flask",
    fileName: "billing_routes.py",
    apiTitle: "Billing Gateway API",
    baseUrl: "http://localhost:5001",
    code: `from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity

billing_bp = Blueprint("billing", __name__)

@billing_bp.route("/api/v1/invoices", methods=["GET"])
@jwt_required()
def list_invoices():
    status = request.args.get("status")
    page = request.args.get("page", 1)
    user_id = get_jwt_identity()
    invoices = invoice_service.find_for_user(user_id, status=status, page=page)
    return jsonify({"invoices": invoices}), 200

@billing_bp.route("/api/v1/invoices", methods=["POST"])
@jwt_required()
def create_invoice():
    data = request.get_json()
    amount = data.get("amount")
    currency = data.get("currency")
    customer_id = data.get("customer_id")
    invoice = invoice_service.create(customer_id=customer_id, amount=amount, currency=currency)
    return jsonify(invoice), 201

@billing_bp.route("/api/v1/invoices/<invoice_id>/refund", methods=["POST"])
@jwt_required()
def refund_invoice(invoice_id):
    data = request.get_json()
    reason = data.get("reason")
    result = stripe_client.refund(invoice_id, reason=reason)
    return jsonify(result), 200

@billing_bp.route("/api/v1/webhooks/stripe", methods=["POST"])
def stripe_webhook():
    payload = request.get_json()
    event_type = payload.get("type")
    webhook_handler.process(event_type, payload)
    return jsonify({"received": True}), 200`,
  },
];
