import { NextFunction, Request, Response } from "express";

function errorHandeler(
  err: any,
  req: Request,
  res: Response,
  next: NextFunction,
) {
  console.error(err.stack);
  res.status(500).json({
    success: false,
    message: "Something went wrong",
    error: err,
  });
}

export default errorHandeler;
