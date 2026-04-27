from sqlalchemy import create_engine

DATABASE_URL = "postgresql://postgres:hammam100@localhost:5432/mydb5"

engine = create_engine(DATABASE_URL, echo=True)
