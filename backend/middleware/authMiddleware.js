import jwt from "jsonwebtoken";

export const protect = (req, res, next) => {
    console.log(req.headers);
    const authHeader = req.headers.authorization;
    if(!authHeader || !authHeader.startsWith("Bearer ")){
        return res.status(401).json({
            message : "Not authorized to access this route"
        });
    }

    const token = authHeader.split(" ")[1];
    try{
        console.log(token);
        const decoded = jwt.verify(token , process.env.JWT_SECRET);
        req.userId = decoded.userId;
        next();
    }
    catch(error){
        return res.status(401).json({
            message : "Not  authorized to access this route"
        })
    }
};

export default protect;