const multer = require("multer");
const cloudinary = require("cloudinary").v2;
const { CloudinaryStorage } = require("multer-storage-cloudinary");
const { BoardImageError } = require("../util/boardInlineImages");

// Cloudinary 설정
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Cloudinary 저장소 설정
const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: "uploads",
    allowed_formats: ["jpg", "jpeg", "png", "gif", "webp", "bmp"],
    transformation: [
      { width: 1920, height: 1080, crop: "limit" },
      { quality: "auto" },
    ],
  },
});

// 파일 필터 (이미지만 허용)
function fileFilter(req, file, cb) {
  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/gif",
    "image/webp",
    "image/bmp",
  ];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new BoardImageError("지원하는 이미지 형식만 첨부할 수 있어요."));
  }
}

// 업로드 미들웨어 생성
const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 },
});

const receiveBoardImages = upload.array("newImages", 6);

function uploadBoardImages(req, res, next) {
  receiveBoardImages(req, res, (error) => {
    if (!error) return next();
    if (error.code === "LIMIT_FILE_SIZE") {
      return res
        .status(400)
        .json({ message: "이미지는 한 장당 5MB까지 첨부할 수 있어요." });
    }
    if (error.code === "LIMIT_UNEXPECTED_FILE") {
      return res
        .status(400)
        .json({ message: "한 번에 이미지 6장까지 첨부할 수 있어요." });
    }
    if (error instanceof BoardImageError) {
      return res.status(400).json({ message: error.message });
    }
    console.error("게시판 이미지 업로드 실패:", error);
    return res
      .status(502)
      .json({ message: "이미지를 올리지 못했어요. 다시 시도해 주세요." });
  });
}

module.exports = { uploadBoardImages, cloudinary };
