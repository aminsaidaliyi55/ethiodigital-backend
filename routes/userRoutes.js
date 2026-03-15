import express from 'express';
const router = express.Router();
import { getAllUsers, createUser, updateUser, deleteUser } from '../controllers/userController.js';

// Matches: GET /api/users
router.get('/', getAllUsers);

// Matches: POST /api/users
router.post('/', createUser);

// Matches: PUT /api/users/:id
router.put('/:id', updateUser);

// Matches: DELETE /api/users/:id
router.delete('/:id', deleteUser);

export default router;