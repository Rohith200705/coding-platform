import { Router } from 'express';
import {
  getChallenges,
  getCourses,
  getChallengeById,
  getChallengeByDay,
} from '../controllers/challengeController';

const router = Router();

// GET /courses -> getCourses (available courses with counts)
router.get('/courses', getCourses);

// GET / -> getChallenges (list all, supports query params: difficulty, course, level, topic, search)
router.get('/', getChallenges);

// GET /day/:day -> getChallengeByDay (must come before /:id)
router.get('/day/:day', getChallengeByDay);

// GET /:id -> getChallengeById
router.get('/:id', getChallengeById);

export default router;
