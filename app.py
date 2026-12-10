import streamlit as st
import pandas as pd

# 1. Cấu hình trang web
st.set_page_config(page_title="Ứng Dụng Tổng Hợp", layout="wide")

# 2. Tiêu đề chính
st.title("📊 Ứng Dụng Phân Tích Dữ Liệu Streamlit")

# 3. Thanh công cụ bên cạnh (Sidebar)
st.sidebar.header("Tùy chọn")
user_name = st.sidebar.text_input("Nhập tên người dùng:", "Bạn")

# 4. Nội dung chính trong giao diện
st.write(f"Xin chào **{user_name}**! Đây là ứng dụng chạy hoàn toàn trong 1 file `app.py`.")

# Tạo các tab chức năng gom trong cùng 1 file
tab1, tab2 = st.tabs(["Nhập dữ liệu", "Xem kết quả"])

with tab1:
    st.subheader("Nhập thông tin")
    num_input = st.number_input("Nhập một số bất kỳ:", value=10)
    if st.button("Tính bình phương"):
        st.success(f"Kết quả: {num_input ** 2}")

with tab2:
    st.subheader("Bảng dữ liệu mẫu")
    df = pd.DataFrame({
        "Tên": ["An", "Bình", "Cường"],
        "Điểm": [8.5, 9.0, 7.5]
    })
    st.dataframe(df)
