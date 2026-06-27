import { Router } from "express";
import { healthcheck } from "../controllers/healthcheck.controllers.js";

const router = Router()

// here this router will handle the routes directed here from the app.js like the "/api/v1/healthcheck" if this http request came with like in the form of "/api/v1/healthcheck/" with a "GET" method then the router will direct that request to the corresponding route, so in this case the healthcheck controller
router.route("/").get(healthcheck) // this is the home route

export default router