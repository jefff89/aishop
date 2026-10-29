# It loads the OpenCLIP image-embedding model and reuses it across requests.
# Loading a large model for every image would be slow, so we want a single reusable instance.
from functools import lru_cache

import open_clip
import torch


MODEL_NAME = "ViT-B-32"
PRETRAINED = "laion2b_s34b_b79k"


def get_device() -> torch.device:
    """Choose CUDA when available; otherwise use CPU."""
    if torch.cuda.is_available():
        return torch.device("cuda")

    return torch.device("cpu")


@lru_cache(maxsize=1)
def get_model():
    """
    Load OpenCLIP once and reuse it.

    The cache prevents the model from being loaded again
    every time an image is processed.
    """
    device = get_device()

    model, _, preprocess = open_clip.create_model_and_transforms(
        MODEL_NAME,
        pretrained=PRETRAINED,
    )

    model = model.to(device)
    model.eval()

    return model, preprocess, device


def encode_image(image) -> torch.Tensor:
    """
    Convert a preprocessed PIL image into an image feature vector.

    The returned vector is not normalized here.
    Normalization will be handled by embeddings.py.
    """
    model, preprocess, device = get_model()

    image_tensor = preprocess(image).unsqueeze(0).to(device)

    with torch.inference_mode():
        features = model.encode_image(image_tensor)

    return features.squeeze(0).cpu()


# How it works
# - get_device() chooses the available inference device.
# - get_model() loads the model and preprocessing transform once.
# - model.eval() switches the model into inference mode.
# - torch.inference_mode() avoids unnecessary gradient calculations.
# - encode_image() accepts a PIL image and returns its feature vector.


# the flow would be:
# image = preprocess_image(uploaded_bytes)
# features = encode_image(image)